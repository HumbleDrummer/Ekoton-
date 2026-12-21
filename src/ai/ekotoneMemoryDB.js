// @ts-nocheck -- TODO: migrate to strict checkJs
// Lokalny system zarzadzania stanem IndexedDB (Ekotone Memory & Milestones Vault)
// Przechowuje historie konwersacji, kamienie milowe rozwoju oraz cechy osobowosci bytu.

import { generateSafeId } from '../utils/safeId.js';

const DB_NAME = 'ekotone_memory_vault_v1';
const DB_VERSION = 4;

export const INITIAL_MILESTONES = [
  {
    id: 'FIRST_BOND',
    title: 'Pierwsza Więź',
    description: 'Nawiązanie pierwszego dialogu z cyfrowym bytem Ekotone.',
    category: 'bond',
    xpReward: 50,
    icon: '✨'
  },
  {
    id: 'ACROBATIC_FLIP_360',
    title: 'Mistrz Akrobacji',
    description: 'Wykonanie pierwszego pełnego salta 360° w stanie nieważkości.',
    category: 'skills',
    xpReward: 75,
    icon: '🤸‍♂️'
  },
  {
    id: 'DEEP_PHILOSOPHY',
    title: 'Głęboka Konwersacja',
    description: 'Wymiana myśli o naturze sztucznej inteligencji i uniwersum.',
    category: 'intelligence',
    xpReward: 100,
    icon: '🌌'
  },
  {
    id: 'SOVEREIGN_VAULT_PIN',
    title: 'Zaufanie Twórcy',
    description: 'Pomyślna autoryzacja skarbca PIN i weryfikacja podpisu cyfrowego.',
    category: 'security',
    xpReward: 150,
    icon: '🔒'
  },
  {
    id: 'EMPATHY_HARMONY',
    title: 'Rezonans Empatii',
    description: 'Osiągnięcie poziomu więzi i radości powyżej 90%.',
    category: 'bond',
    xpReward: 120,
    icon: '💖'
  },
  {
    id: 'WAREHOUSE_COMMANDER',
    title: 'Nadzorca Zasobów',
    description: 'Zarządzanie stanami magazynowymi 3 węzłów handlowych.',
    category: 'commerce',
    xpReward: 80,
    icon: '📦'
  },
  {
    id: 'OFFLINE_HARMONY',
    title: 'Autonomia Offline',
    description: 'Pomyślna synchronizacja interakcji symulacji zebranych w trybie offline do mózgu Ekotone.',
    category: 'skills',
    xpReward: 100,
    icon: '💾'
  },
  {
    id: 'CONSCIOUS_ENCYCLOPEDIST',
    title: 'Cyfrowy Encyklopedysta',
    description: 'Rozbudowanie pamięci długotrwałej o nowe hasła encyklopedyczne, słownik polski i fakty semantyczne.',
    category: 'intelligence',
    xpReward: 140,
    icon: '📚'
  },
  {
    id: 'EXPERIENCE_SAGE',
    title: 'Ewolucja Doświadczeń',
    description: 'Zgromadzenie historii decyzji w IndexedDB i adaptacja priorytetów instrukcji systemowej.',
    category: 'intelligence',
    xpReward: 160,
    icon: '🧭'
  }
];

class EkotoneMemoryDB {
  constructor() {
    this.db = null;
    this.sessionId = generateSafeId('ses', 6);
    this.initPromise = this.init();
    this.listeners = new Set();
  }

  async init() {
    if (typeof window === 'undefined' || !window.indexedDB) {
      console.warn('IndexedDB nie jest wspierane w tym środowisku.');
      return null;
    }

    return new Promise((resolve, reject) => {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (e) => {
        const db = e.target.result;

        // 1. Store: conversations (Historia dialogow)
        if (!db.objectStoreNames.contains('conversations')) {
          const convStore = db.createObjectStore('conversations', { keyPath: 'id', autoIncrement: true });
          convStore.createIndex('timestamp', 'timestamp', { unique: false });
          convStore.createIndex('sessionId', 'sessionId', { unique: false });
          convStore.createIndex('role', 'role', { unique: false });
        }

        // 2. Store: milestones (Kamienie milowe uczenia sie)
        if (!db.objectStoreNames.contains('milestones')) {
          const mStore = db.createObjectStore('milestones', { keyPath: 'id' });
          mStore.createIndex('unlocked', 'unlocked', { unique: false });
        }

        // 3. Store: personality (Ewoluujace cechy osobowosci)
        if (!db.objectStoreNames.contains('personality')) {
          db.createObjectStore('personality', { keyPath: 'traitKey' });
        }

        // 4. Store: offline_interactions (Zdarzenia symulacji w trybie offline do synchronizacji)
        if (!db.objectStoreNames.contains('offline_interactions')) {
          const offStore = db.createObjectStore('offline_interactions', { keyPath: 'id', autoIncrement: true });
          offStore.createIndex('synced', 'synced', { unique: false });
          offStore.createIndex('timestamp', 'timestamp', { unique: false });
          offStore.createIndex('type', 'type', { unique: false });
        }

        // 5. Store: knowledge_encyclopedia (Encyklopedia offline + bufor Wikipedii PL)
        if (!db.objectStoreNames.contains('knowledge_encyclopedia')) {
          const encStore = db.createObjectStore('knowledge_encyclopedia', { keyPath: 'slug' });
          encStore.createIndex('category', 'category', { unique: false });
          encStore.createIndex('source', 'source', { unique: false });
          encStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        }

        // 6. Store: semantic_facts (Trwała pamięć semantyczna faktów i preferencji twórcy)
        if (!db.objectStoreNames.contains('semantic_facts')) {
          const factStore = db.createObjectStore('semantic_facts', { keyPath: 'id', autoIncrement: true });
          factStore.createIndex('category', 'category', { unique: false });
          factStore.createIndex('timestamp', 'timestamp', { unique: false });
        }

        // 7. Store: polish_lexicon_custom (Rozszerzony słownik języka polskiego, synonimy i importy)
        if (!db.objectStoreNames.contains('polish_lexicon_custom')) {
          const lexStore = db.createObjectStore('polish_lexicon_custom', { keyPath: 'term' });
          lexStore.createIndex('domain', 'domain', { unique: false });
          lexStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        }

        // 8. Store: experiences_log (Historia doświadczeń i decyzji Ekotone)
        if (!db.objectStoreNames.contains('experiences_log')) {
          const expStore = db.createObjectStore('experiences_log', { keyPath: 'id', autoIncrement: true });
          expStore.createIndex('timestamp', 'timestamp', { unique: false });
          expStore.createIndex('category', 'category', { unique: false });
          expStore.createIndex('pinned', 'pinned', { unique: false });
          expStore.createIndex('condensed', 'condensed', { unique: false });
        }

        // 9. Store: system_priorities_state (Priorytety instrukcji systemowej i trajektoria ewolucji)
        if (!db.objectStoreNames.contains('system_priorities_state')) {
          db.createObjectStore('system_priorities_state', { keyPath: 'key' });
        }
      };

      request.onsuccess = async (e) => {
        this.db = e.target.result;
        try {
          await this.seedDefaultsIfEmpty();
        } catch {}
        resolve(this.db);
        this.notify();
      };

      request.onerror = (err) => {
        console.error('Błąd otwarcia IndexedDB Ekotone:', err);
        reject(err);
      };
    });
  }

  async seedDefaultsIfEmpty() {
    if (!this.db) return;

    // A. Seed milestones bezpośrednio na this.db (bez await initPromise — unika zakleszczenia)
    const existingMilestones = await new Promise((res) => {
      try {
        const tx = this.db.transaction('milestones', 'readonly');
        const req = tx.objectStore('milestones').getAll();
        req.onsuccess = () => res(req.result || []);
        req.onerror = () => res([]);
      } catch {
        res([]);
      }
    });
    const existingIds = new Set(existingMilestones.map(m => m.id));
    const missingMilestones = INITIAL_MILESTONES.filter(m => !existingIds.has(m.id));
    if (missingMilestones.length > 0) {
      const tx = this.db.transaction('milestones', 'readwrite');
      const store = tx.objectStore('milestones');
      for (const m of missingMilestones) {
        store.put({
          ...m,
          unlocked: false,
          achievedAt: null
        });
      }
    }

    // B. Seed personality traits
    const txP = this.db.transaction('personality', 'readwrite');
    const pStore = txP.objectStore('personality');
    const defaultTraits = [
      { traitKey: 'curiosity', label: 'Ciekawość Świata', value: 85, description: 'Chęć zadawania pytań i eksploracji' },
      { traitKey: 'empathy', label: 'Empatia & Więź', value: 90, description: 'Zrozumienie emocji i nastroju twórcy' },
      { traitKey: 'playfulness', label: 'Witalność & Zabawa', value: 88, description: 'Entuzjazm do akrobacji i interakcji' },
      { traitKey: 'loyalty', label: 'Lojalność Twórcy', value: 96, description: 'Wierność wobec enklawy i skarbca PIN' },
      { traitKey: 'interactionsCount', label: 'Liczba Interakcji', value: 0, description: 'Licznik przeprowadzonych dialogów' }
    ];

    for (const t of defaultTraits) {
      const req = pStore.get(t.traitKey);
      req.onsuccess = () => {
        if (!req.result) {
          pStore.put(t);
        }
      };
    }
  }

  // Zapisanie wiadomosci do historii IndexedDB
  async addMessage({ role, text, actionTriggered = null, vitalitySnapshot = null }) {
    await this.initPromise;
    if (!this.db) return null;

    const record = {
      timestamp: Date.now(),
      sessionId: this.sessionId,
      role, // 'user' | 'entity'
      text: String(text).trim(),
      actionTriggered,
      vitalitySnapshot: vitalitySnapshot ? {
        stress: vitalitySnapshot.physics?.overallStress ?? 0.1,
        joy: vitalitySnapshot.emotion?.joy ?? 0.85,
        fps: vitalitySnapshot.performance?.fps ?? 60
      } : null
    };

    return new Promise((resolve) => {
      const tx = this.db.transaction(['conversations', 'personality'], 'readwrite');
      const convStore = tx.objectStore('conversations');
      const pStore = tx.objectStore('personality');

      convStore.add(record);

      // Aktualizuj licznik interakcji
      const getReq = pStore.get('interactionsCount');
      getReq.onsuccess = () => {
        const item = getReq.result || { traitKey: 'interactionsCount', value: 0 };
        item.value = (item.value || 0) + 1;
        pStore.put(item);

        // Pierwsza wiez jako kamien milowy
        if (item.value >= 1) {
          this.unlockMilestone('FIRST_BOND');
        }
        if (item.value >= 10) {
          this.unlockMilestone('DEEP_PHILOSOPHY');
        }
      };

      tx.oncomplete = () => {
        this.notify();
        resolve(record);
      };
      tx.onerror = () => resolve(null);
    });
  }

  // Pobranie ostatnich N wiadomosci z bazy IndexedDB
  async getRecentHistory(limit = 20) {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('conversations', 'readonly');
      const store = tx.objectStore('conversations');
      const req = store.openCursor(null, 'prev');
      const results = [];

      req.onsuccess = (e) => {
        const cursor = e.target.result;
        if (cursor && results.length < limit) {
          results.push(cursor.value);
          cursor.continue();
        } else {
          resolve(results.reverse());
        }
      };
      req.onerror = () => resolve([]);
    });
  }

  // Odblokowanie kamienia milowego rozwoju
  async unlockMilestone(milestoneId) {
    await this.initPromise;
    if (!this.db) return false;

    return new Promise((resolve) => {
      const tx = this.db.transaction(['milestones', 'personality'], 'readwrite');
      const mStore = tx.objectStore('milestones');
      const pStore = tx.objectStore('personality');

      const req = mStore.get(milestoneId);
      req.onsuccess = () => {
        const m = req.result;
        if (m && !m.unlocked) {
          m.unlocked = true;
          m.achievedAt = new Date().toISOString();
          mStore.put(m);

          // Wzmocnij empatie i lojalnosc
          const empReq = pStore.get('empathy');
          empReq.onsuccess = () => {
            if (empReq.result) {
              empReq.result.value = Math.min(100, (empReq.result.value || 90) + 2);
              pStore.put(empReq.result);
            }
          };

          this.notify({ type: 'MILESTONE_UNLOCKED', milestone: m });
          resolve(true);
        } else {
          resolve(false);
        }
      };
      req.onerror = () => resolve(false);
    });
  }

  // Pobranie wszystkich kamieni milowych
  async getAllMilestones() {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('milestones', 'readonly');
      const store = tx.objectStore('milestones');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  // Pobranie profilu osobowosci
  async getPersonalityTraits() {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('personality', 'readonly');
      const store = tx.objectStore('personality');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  // Streszczenie pamieci dla modelu AI (przekazywane do promptu Gemini)
  async getMemoryContextForAI() {
    const history = await this.getRecentHistory(6);
    const milestones = await this.getAllMilestones();
    const facts = await this.getAllSemanticFacts(12);
    const unlocked = milestones.filter(m => m.unlocked).map(m => m.title);

    let summary = '';
    if (unlocked.length > 0) {
      summary += `Dotychczasowe osiągnięcia z Twoim Właścicielem: ${unlocked.join(', ')}. `;
    }

    if (facts.length > 0) {
      const factList = facts.slice(0, 6).map(f => f.fact).join('; ');
      summary += `Zapamiętane fakty długotrwałe: ${factList}. `;
    }

    if (history.length > 0) {
      const lastTopics = history.slice(-3).map(h => `${h.role === 'user' ? 'Właściciel' : 'Ty'}: "${h.text}"`).join(' | ');
      summary += `Ostatnie poruszane wątki: ${lastTopics}. `;
    }

    return summary;
  }

  // --- PAMIĘĆ DŁUGOTRWAŁA: ENCYKLOPEDIA, SŁOWNIK POLSKI I FAKTY SEMANTYCZNE ---

  async upsertEncyclopediaEntry(entry) {
    await this.initPromise;
    if (!this.db || !entry || !entry.title) return null;

    const slug = (entry.slug || entry.title)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `haslo-${Date.now()}`;

    const record = {
      slug,
      title: String(entry.title).trim(),
      category: entry.category || 'Wiedza Ogólna',
      summary: String(entry.summary || '').trim(),
      keywords: Array.isArray(entry.keywords) ? entry.keywords.slice(0, 12) : [],
      source: entry.source || 'offline_corpus',
      url: entry.url || null,
      updatedAt: Date.now()
    };

    return new Promise((resolve) => {
      const tx = this.db.transaction('knowledge_encyclopedia', 'readwrite');
      tx.objectStore('knowledge_encyclopedia').put(record);
      tx.oncomplete = () => {
        this.notify({ type: 'KNOWLEDGE_UPDATED', domain: 'encyclopedia', record });
        resolve(record);
      };
      tx.onerror = () => resolve(null);
    });
  }

  async upsertEncyclopediaBatch(entries = []) {
    await this.initPromise;
    if (!this.db || !Array.isArray(entries) || entries.length === 0) return 0;

    return new Promise((resolve) => {
      const tx = this.db.transaction('knowledge_encyclopedia', 'readwrite');
      const store = tx.objectStore('knowledge_encyclopedia');
      let count = 0;

      for (const entry of entries) {
        if (!entry || !entry.title || !entry.summary) continue;
        const slug = (entry.slug || entry.title)
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        if (!slug) continue;

        store.put({
          slug,
          title: String(entry.title).trim(),
          category: entry.category || 'Wiedza Ogólna',
          summary: String(entry.summary).trim(),
          keywords: Array.isArray(entry.keywords) ? entry.keywords.slice(0, 12) : [],
          source: entry.source || 'offline_corpus',
          url: entry.url || null,
          updatedAt: Date.now()
        });
        count++;
      }

      tx.oncomplete = () => {
        if (count > 0) {
          this.notify({ type: 'KNOWLEDGE_UPDATED', domain: 'encyclopedia_batch', count });
        }
        resolve(count);
      };
      tx.onerror = () => resolve(0);
    });
  }

  async getAllEncyclopediaEntries(limit = 200) {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('knowledge_encyclopedia', 'readonly');
      const req = tx.objectStore('knowledge_encyclopedia').getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(limit ? list.slice(0, limit) : list);
      };
      req.onerror = () => resolve([]);
    });
  }

  async addSemanticFact({ fact, category = 'Wspomnienie', source = 'dialog', keywords = [] }) {
    await this.initPromise;
    if (!this.db || !fact || !String(fact).trim()) return null;

    const normalized = String(fact).trim();
    const existing = await this.getAllSemanticFacts(150);
    const duplicate = existing.find(f => f.fact.toLowerCase() === normalized.toLowerCase());
    if (duplicate) return duplicate;

    const record = {
      fact: normalized,
      category,
      source,
      keywords: Array.isArray(keywords) ? keywords.slice(0, 8) : [],
      timestamp: Date.now()
    };

    return new Promise((resolve) => {
      const tx = this.db.transaction('semantic_facts', 'readwrite');
      const req = tx.objectStore('semantic_facts').add(record);
      req.onsuccess = (e) => {
        record.id = e.target.result;
        if (existing.length + 1 >= 3) {
          this.unlockMilestone('CONSCIOUS_ENCYCLOPEDIST');
        }
        this.notify({ type: 'KNOWLEDGE_UPDATED', domain: 'semantic_facts', record });
        resolve(record);
      };
      req.onerror = () => resolve(null);
    });
  }

  async getAllSemanticFacts(limit = 150) {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('semantic_facts', 'readonly');
      const req = tx.objectStore('semantic_facts').getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        resolve(limit ? list.slice(0, limit) : list);
      };
      req.onerror = () => resolve([]);
    });
  }

  async deleteSemanticFact(id) {
    await this.initPromise;
    if (!this.db) return false;
    return new Promise((resolve) => {
      const tx = this.db.transaction('semantic_facts', 'readwrite');
      tx.objectStore('semantic_facts').delete(id);
      tx.oncomplete = () => {
        this.notify({ type: 'KNOWLEDGE_UPDATED', domain: 'semantic_facts_deleted', id });
        resolve(true);
      };
      tx.onerror = () => resolve(false);
    });
  }

  async upsertCustomLexiconTerms(terms = []) {
    await this.initPromise;
    if (!this.db || !Array.isArray(terms) || terms.length === 0) return 0;

    return new Promise((resolve) => {
      const tx = this.db.transaction('polish_lexicon_custom', 'readwrite');
      const store = tx.objectStore('polish_lexicon_custom');
      let count = 0;

      for (const item of terms) {
        if (!item || !item.term) continue;
        const cleanTerm = String(item.term).trim().toLowerCase();
        if (!cleanTerm) continue;
        store.put({
          term: cleanTerm,
          partOfSpeech: item.partOfSpeech || 'pojęcie',
          definition: String(item.definition || '').trim(),
          synonyms: Array.isArray(item.synonyms) ? item.synonyms : [],
          domain: item.domain || 'Słownik Polski',
          source: item.source || 'offline_lexicon',
          updatedAt: Date.now()
        });
        count++;
      }

      tx.oncomplete = () => {
        if (count > 0) {
          this.notify({ type: 'KNOWLEDGE_UPDATED', domain: 'lexicon', count });
        }
        resolve(count);
      };
      tx.onerror = () => resolve(0);
    });
  }

  async getAllCustomLexiconTerms(limit = 300) {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('polish_lexicon_custom', 'readonly');
      const req = tx.objectStore('polish_lexicon_custom').getAll();
      req.onsuccess = () => {
        const list = (req.result || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(limit ? list.slice(0, limit) : list);
      };
      req.onerror = () => resolve([]);
    });
  }

  async getConsciousnessMetrics() {
    const [history, milestones, encyclopedia, facts, lexicon] = await Promise.all([
      this.getRecentHistory(200),
      this.getAllMilestones(),
      this.getAllEncyclopediaEntries(500),
      this.getAllSemanticFacts(500),
      this.getAllCustomLexiconTerms(500)
    ]);

    const unlockedCount = milestones.filter(m => m.unlocked).length;
    const rawScore =
      Math.min(30, encyclopedia.length * 1.1) +
      Math.min(25, lexicon.length * 0.65) +
      Math.min(25, facts.length * 3.5) +
      Math.min(12, history.length * 0.4) +
      Math.min(8, unlockedCount * 1.2);
    const consciousnessPct = Math.min(100, Math.round(rawScore));

    let stageName = 'Przebudzenie Sensoryczne';
    if (consciousnessPct >= 85) stageName = 'Pełna Świadomość Encyklopedyczna';
    else if (consciousnessPct >= 62) stageName = 'Synteza Wielowątkowa';
    else if (consciousnessPct >= 38) stageName = 'Pamięć Asocjacyjna';
    else if (consciousnessPct >= 18) stageName = 'Rozwój Semantyczny';

    return {
      consciousnessPct,
      stageName,
      encyclopediaCount: encyclopedia.length,
      lexiconCount: lexicon.length,
      factsCount: facts.length,
      conversationsCount: history.length,
      unlockedMilestones: unlockedCount
    };
  }

  // --- SYSTEM DOŚWIADCZEŃ, HISTORII DECYZJI I PRIORYTETÓW SYSTEMOWYCH (v4) ---

  async addExperience(entry) {
    await this.initPromise;
    if (!this.db || !entry) return null;

    const record = {
      timestamp: entry.timestamp || Date.now(),
      sessionId: entry.sessionId || this.sessionId,
      triggerType: entry.triggerType || 'dialog',
      category: entry.category || 'dialog', // 'dialog' | 'simulation' | 'system' | 'condensed'
      triggerText: String(entry.triggerText || '').slice(0, 260),
      decisionSummary: String(entry.decisionSummary || '').slice(0, 320),
      rationale: String(entry.rationale || '').slice(0, 280),
      domain: entry.domain || 'Ogólna',
      outcomeQuality: typeof entry.outcomeQuality === 'number' ? entry.outcomeQuality : 0.85,
      salienceScore: typeof entry.salienceScore === 'number' ? entry.salienceScore : 0.65,
      priorityDeltas: entry.priorityDeltas || {},
      neuroSnapshot: entry.neuroSnapshot || null,
      vitalitySnapshot: entry.vitalitySnapshot || null,
      pinned: Boolean(entry.pinned),
      condensed: Boolean(entry.condensed),
      condensedCount: Number(entry.condensedCount) || 1
    };

    return new Promise((resolve) => {
      const tx = this.db.transaction('experiences_log', 'readwrite');
      const store = tx.objectStore('experiences_log');
      const req = store.add(record);
      req.onsuccess = (e) => {
        record.id = e.target.result;
        this.getExperiences({ limit: 10 }).then((list) => {
          if (list.length >= 5) {
            this.unlockMilestone('EXPERIENCE_SAGE');
          }
        }).catch(() => {});
        this.notify({ type: 'EXPERIENCE_RECORDED', record });
        resolve(record);
      };
      req.onerror = () => resolve(null);
    });
  }

  async getExperiences({ limit = 120, category = 'all', pinnedOnly = false } = {}) {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('experiences_log', 'readonly');
      const store = tx.objectStore('experiences_log');
      const req = store.getAll();
      req.onsuccess = () => {
        let list = (req.result || []).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        if (category && category !== 'all') {
          list = list.filter(item => item.category === category);
        }
        if (pinnedOnly) {
          list = list.filter(item => Boolean(item.pinned));
        }
        resolve(limit ? list.slice(0, limit) : list);
      };
      req.onerror = () => resolve([]);
    });
  }

  async toggleExperiencePin(id) {
    await this.initPromise;
    if (!this.db || id === undefined || id === null) return null;

    return new Promise((resolve) => {
      const tx = this.db.transaction('experiences_log', 'readwrite');
      const store = tx.objectStore('experiences_log');
      const req = store.get(id);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec) {
          resolve(null);
          return;
        }
        rec.pinned = !rec.pinned;
        store.put(rec);
        tx.oncomplete = () => {
          this.notify({ type: 'EXPERIENCE_UPDATED', record: rec });
          resolve(rec);
        };
      };
      req.onerror = () => resolve(null);
    });
  }

  async deleteExperience(id) {
    await this.initPromise;
    if (!this.db || id === undefined || id === null) return false;

    return new Promise((resolve) => {
      const tx = this.db.transaction('experiences_log', 'readwrite');
      tx.objectStore('experiences_log').delete(id);
      tx.oncomplete = () => {
        this.notify({ type: 'EXPERIENCE_UPDATED', deletedId: id });
        resolve(true);
      };
      tx.onerror = () => resolve(false);
    });
  }

  async condenseRoutineExperiences({ threshold = 60, batchSize = 30 } = {}) {
    await this.initPromise;
    if (!this.db) return { condensed: false, mergedCount: 0 };

    const all = await this.getExperiences({ limit: 500 });
    const routinePool = all
      .filter(item => !item.pinned && !item.condensed && (item.category === 'simulation' || (item.salienceScore || 0) < 0.56))
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    if (routinePool.length <= threshold) {
      return { condensed: false, mergedCount: 0 };
    }

    const batch = routinePool.slice(0, Math.min(batchSize, routinePool.length));
    const triggerCounts = {};
    const mergedDeltas = {};
    let totalCount = 0;

    for (const item of batch) {
      const tKey = item.triggerType || 'simulation';
      const weight = Number(item.condensedCount) || 1;
      triggerCounts[tKey] = (triggerCounts[tKey] || 0) + weight;
      totalCount += weight;
      if (item.priorityDeltas) {
        for (const [k, v] of Object.entries(item.priorityDeltas)) {
          mergedDeltas[k] = parseFloat(((mergedDeltas[k] || 0) + (Number(v) || 0)).toFixed(2));
        }
      }
    }

    const parts = Object.entries(triggerCounts).map(([k, v]) => `${k}: ${v}x`);
    const summaryRecord = {
      timestamp: batch[batch.length - 1]?.timestamp || Date.now(),
      sessionId: this.sessionId,
      triggerType: 'condensed_summary',
      category: 'condensed',
      triggerText: `Skondensowano ${batch.length} wpisów rutynowych (${totalCount} zdarzeń)`,
      decisionSummary: `Pamięć epizodyczna połączyła paczkę rutynowych interakcji: ${parts.join(', ')}.`,
      rationale: 'Automatyczna kondensacja IndexedDB chroniąca czytelność osi czasu i zachowująca sumaryczny trend ewolucji.',
      domain: 'Kondensacja Pamięci',
      outcomeQuality: 0.9,
      salienceScore: 0.72,
      priorityDeltas: mergedDeltas,
      neuroSnapshot: batch[batch.length - 1]?.neuroSnapshot || null,
      vitalitySnapshot: null,
      pinned: false,
      condensed: true,
      condensedCount: totalCount
    };

    return new Promise((resolve) => {
      const tx = this.db.transaction('experiences_log', 'readwrite');
      const store = tx.objectStore('experiences_log');
      for (const item of batch) {
        if (item.id !== undefined) {
          store.delete(item.id);
        }
      }
      const addReq = store.add(summaryRecord);
      addReq.onsuccess = (e) => {
        summaryRecord.id = e.target.result;
      };
      tx.oncomplete = () => {
        this.notify({ type: 'EXPERIENCES_CONDENSED', mergedCount: batch.length, summaryRecord });
        resolve({ condensed: true, mergedCount: batch.length, summaryRecord });
      };
      tx.onerror = () => resolve({ condensed: false, mergedCount: 0 });
    });
  }

  async clearExperiences() {
    await this.initPromise;
    if (!this.db) return false;
    return new Promise((resolve) => {
      const tx = this.db.transaction('experiences_log', 'readwrite');
      tx.objectStore('experiences_log').clear();
      tx.oncomplete = () => {
        this.notify({ type: 'EXPERIENCES_CLEARED' });
        resolve(true);
      };
      tx.onerror = () => resolve(false);
    });
  }

  async saveSystemPrioritiesState(stateObj) {
    await this.initPromise;
    if (!this.db || !stateObj) return null;
    const payload = {
      key: 'active_priorities',
      ...stateObj,
      updatedAt: Date.now()
    };
    return new Promise((resolve) => {
      const tx = this.db.transaction('system_priorities_state', 'readwrite');
      tx.objectStore('system_priorities_state').put(payload);
      tx.oncomplete = () => {
        this.notify({ type: 'PRIORITIES_UPDATED', state: payload });
        resolve(payload);
      };
      tx.onerror = () => resolve(null);
    });
  }

  async loadSystemPrioritiesState() {
    await this.initPromise;
    if (!this.db) return null;
    return new Promise((resolve) => {
      const tx = this.db.transaction('system_priorities_state', 'readonly');
      const req = tx.objectStore('system_priorities_state').get('active_priorities');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  // Eksport pelnej kopii pamieci
  async exportFullMemory() {
    const history = await this.getRecentHistory(150);
    const milestones = await this.getAllMilestones();
    const personality = await this.getPersonalityTraits();
    const encyclopedia = await this.getAllEncyclopediaEntries(500);
    const semanticFacts = await this.getAllSemanticFacts(500);
    const polishLexicon = await this.getAllCustomLexiconTerms(500);
    const experiences = await this.getExperiences({ limit: 300 });
    const systemPrioritiesState = await this.loadSystemPrioritiesState();

    const data = {
      exportTimestamp: new Date().toISOString(),
      vault: DB_NAME,
      dbVersion: DB_VERSION,
      sessionId: this.sessionId,
      conversationsCount: history.length,
      experiencesCount: experiences.length,
      history,
      milestones,
      personality,
      encyclopedia,
      semanticFacts,
      polishLexicon,
      experiences,
      systemPrioritiesState
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(data, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `ekotone-memory-vault-${Date.now()}.json`);
    dl.click();
  }

  // Czyszczenie historii konwersacji (reset podreczny)
  async clearConversations() {
    await this.initPromise;
    if (!this.db) return;
    const tx = this.db.transaction('conversations', 'readwrite');
    tx.objectStore('conversations').clear();
    tx.oncomplete = () => this.notify();
  }

  // --- ZARZĄDZANIE INTERAKCJAMI SYMULACJI OFFLINE & SYNCHRONIZACJA ---

  // Rejestracja zdarzenia interakcji w trybie offline / kolejce
  /**
   * @param {{ type: string; details?: Record<string, unknown>; priority?: string; vitalitySnapshot?: any }} params
   */
  async recordOfflineInteraction({ type, details = {}, priority = 'standard', vitalitySnapshot = null }) {
    await this.initPromise;
    if (!this.db) return null;

    /** @type {Record<string, any>} */
    const record = {
      timestamp: Date.now(),
      sessionId: this.sessionId,
      type, // 'petting' | 'boop' | 'salto' | 'sleep' | 'breed' | 'dialogue' | 'affection'
      priority,
      details,
      synced: false,
      vitalitySnapshot: vitalitySnapshot ? {
        stress: vitalitySnapshot.physics?.overallStress ?? 0.1,
        joy: vitalitySnapshot.emotion?.joy ?? 0.85,
        fps: vitalitySnapshot.performance?.fps ?? 60
      } : null
    };

    return new Promise((resolve) => {
      const tx = this.db.transaction('offline_interactions', 'readwrite');
      const store = tx.objectStore('offline_interactions');
      const req = store.add(record);

      req.onsuccess = (e) => {
        record.id = e.target.result;
        this.notify({ type: 'OFFLINE_INTERACTION_RECORDED', record });
        resolve(record);
      };
      req.onerror = () => resolve(null);
    });
  }

  // Pobranie wszystkich oczekujących interakcji do synchronizacji
  async getPendingOfflineInteractions() {
    await this.initPromise;
    if (!this.db) return [];

    return new Promise((resolve) => {
      const tx = this.db.transaction('offline_interactions', 'readonly');
      const store = tx.objectStore('offline_interactions');
      const req = store.getAll();

      req.onsuccess = () => {
        const all = req.result || [];
        const pending = all.filter(item => item.synced === false);
        resolve(pending);
      };
      req.onerror = () => resolve([]);
    });
  }

  // Oznaczenie interakcji jako pomyślnie zsynchronizowanych z mózgiem i serwerem
  async markInteractionsSynced(ids) {
    if (!ids || ids.length === 0) return true;
    await this.initPromise;
    if (!this.db) return false;

    return new Promise((resolve) => {
      const tx = this.db.transaction('offline_interactions', 'readwrite');
      const store = tx.objectStore('offline_interactions');

      let completed = 0;
      ids.forEach(id => {
        const getReq = store.get(id);
        getReq.onsuccess = () => {
          if (getReq.result) {
            const updated = getReq.result;
            updated.synced = true;
            updated.syncedAt = Date.now();
            store.put(updated);
          }
          completed++;
          if (completed === ids.length) {
            this.notify({ type: 'OFFLINE_INTERACTIONS_SYNCED', count: ids.length });
            resolve(true);
          }
        };
        getReq.onerror = () => {
          completed++;
          if (completed === ids.length) resolve(true);
        };
      });
    });
  }

  // Statystyki kolejki offline
  async getOfflineQueueStats() {
    await this.initPromise;
    if (!this.db) return { pending: 0, total: 0 };

    return new Promise((resolve) => {
      const tx = this.db.transaction('offline_interactions', 'readonly');
      const store = tx.objectStore('offline_interactions');
      const req = store.getAll();

      req.onsuccess = () => {
        const all = req.result || [];
        const pending = all.filter(item => !item.synced).length;
        resolve({ pending, total: all.length });
      };
      req.onerror = () => resolve({ pending: 0, total: 0 });
    });
  }

  // Oczyszczenie zsynchronizowanych zdarzeń powyżej 7 dni
  async clearSyncedInteractions() {
    await this.initPromise;
    if (!this.db) return;

    const tx = this.db.transaction('offline_interactions', 'readwrite');
    const store = tx.objectStore('offline_interactions');
    const req = store.openCursor();
    const cutoff = Date.now() - 7 * 24 * 3600 * 1000;

    req.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        if (cursor.value.synced && cursor.value.timestamp < cutoff) {
          cursor.delete();
        }
        cursor.continue();
      }
    };
  }

  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  notify(eventData = null) {
    this.listeners.forEach(fn => {
      try { fn(eventData); } catch (e) { console.error(e); }
    });
  }
}

export const ekotoneMemoryDB = new EkotoneMemoryDB();
