/**
 * Ekotone Offline Simulation Sync Manager
 * Koordynuje lokalne gromadzenie zdarzeń symulacji w trybie offline (IndexedDB),
 * współpracuje z kolejką Workbox BackgroundSync w Service Workerze,
 * oraz dokonuje automatycznej synchronizacji i wchłonięcia danych do Mózgu Ekotone po powrocie połączenia.
 */

import { ekotoneMemoryDB } from './ekotoneMemoryDB.js';
import { vitalityEngine } from './vitalityEngine.js';
import { integrityCard } from '../security/integrityCard.js';

class OfflineSyncManager {
  constructor() {
    /** @type {any} */
    this.brain = null;
    /** @type {((msg: string) => void) | null} */
    this.onNotification = null;
    this.isOnline = typeof navigator !== 'undefined' ? (navigator.onLine ?? true) : true;
    this.lastPettingTime = 0;
    this.isSyncing = false;
    /** @type {Set<(data: Record<string, unknown>) => void>} */
    this.listeners = new Set();

    this.bindNetworkEvents();
    this.bindServiceWorkerSync();
  }

  /** @param {{ brain?: any; onNotification?: ((msg: string) => void) | null }} params */
  init({ brain, onNotification = null }) {
    this.brain = brain;
    this.onNotification = onNotification;

    // Sprawdź czy po odświeżeniu/starcie aplikacji są oczekujące zdarzenia offline
    if (this.isOnline) {
      setTimeout(() => this.syncNow(), 1500);
    }
  }

  bindNetworkEvents() {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
      this.isOnline = true;
      this.notifyListeners({ status: 'online' });
      // Odczekaj chwilę na ustabilizowanie socketu sieciowego
      setTimeout(() => {
        this.syncNow();
      }, 800);
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.notifyListeners({ status: 'offline' });
      if (this.onNotification) {
        this.onNotification('Tryb offline aktywny: interakcje z Ekotone są bezpiecznie buforowane lokalnie.');
      }
    });
  }

  bindServiceWorkerSync() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    // Odbiór powiadomień z Workbox BackgroundSync
    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'WORKBOX_BACKGROUND_SYNC_TRIGGERED') {
        this.syncNow();
      }
    });
  }

  /**
   * Rejestruje interakcję z symulacją z priorytetyzacją zdarzeń (CRITICAL vs STANDARD)
   * @param {{ type: string; details?: Record<string, unknown>; vitalitySnapshot?: any; priority?: string }} params
   */
  async recordInteraction({ type, details = {}, vitalitySnapshot = null, priority = 'standard' }) {
    const now = Date.now();

    // Dławienie (Throttling) wyłącznie dla ciągłego głaskania o standardowym priorytecie
    if (type === 'petting' && priority !== 'critical') {
      if (now - this.lastPettingTime < 1800) {
        return null;
      }
      this.lastPettingTime = now;
    }

    const currentSnapshot = vitalitySnapshot || vitalityEngine.getSnapshot();

    // 1. Zapis lokalny w IndexedDB (z flagą synced: false i priorytetem)
    const localRecord = await ekotoneMemoryDB.recordOfflineInteraction({
      type,
      details,
      priority,
      vitalitySnapshot: currentSnapshot
    });

    // 1b. Kryptograficzne opieczętowanie interakcji HMAC w Shardzie Znak
    try {
      await integrityCard.signInteraction({
        type: `sim_${type}`,
        details,
        timestamp: now
      });
    } catch {}

    // 2. Jeśli zdarzenie jest krytyczne lub jesteśmy online, dokonaj natychmiastowej próby wysyłki
    if (this.isOnline) {
      try {
        fetch('/api/simulation/interactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: localRecord ? localRecord.id : null,
            type,
            priority,
            details,
            timestamp: now,
            vitality: {
              stress: currentSnapshot.physics?.overallStress ?? 0.1,
              joy: currentSnapshot.emotion?.joy ?? 0.85
            }
          })
        }).then(res => {
          if (res.ok && localRecord && localRecord.id) {
            ekotoneMemoryDB.markInteractionsSynced([localRecord.id]);
          }
        }).catch(() => {});
      } catch {}
    }

    this.notifyListeners({ type: 'INTERACTION_RECORDED', interaction: localRecord, isOnline: this.isOnline });
    return localRecord;
  }

  /**
   * Główna procedura synchronizacji zbuforowanych interakcji do Mózgu Ekotone
   */
  async syncNow() {
    if (this.isSyncing) return null;
    this.isSyncing = true;

    try {
      const pending = await ekotoneMemoryDB.getPendingOfflineInteractions();
      if (!pending || pending.length === 0) {
        this.isSyncing = false;
        return { syncedCount: 0 };
      }

      const ids = pending.map((/** @type {any} */ item) => item.id).filter(Boolean);

      // 1. Przekaż do Mózgu Ekotone celem zaktualizowania pamięci i relacji
      if (this.brain && typeof this.brain.absorbOfflineInteractions === 'function') {
        await this.brain.absorbOfflineInteractions(pending);
      }

      // 2. Wyślij zbiorczy pakiet synchronizacji do backendu
      try {
        await fetch('/api/simulation/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            interactions: pending,
            syncedAt: Date.now()
          })
        });
      } catch {}

      // 3. Oznacz zdarzenia w IndexedDB jako zsynchronizowane
      await ekotoneMemoryDB.markInteractionsSynced(ids);

      this.notifyListeners({ type: 'SYNC_COMPLETED', count: pending.length });
      this.isSyncing = false;
      return { syncedCount: pending.length, items: pending };
    } catch (err) {
      console.warn('Błąd podczas synchronizacji offline do mózgu:', err);
      this.isSyncing = false;
      return null;
    }
  }

  async getStats() {
    return await ekotoneMemoryDB.getOfflineQueueStats();
  }

  /** @param {(data: Record<string, unknown>) => void} callback */
  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /** @param {Record<string, unknown>} data */
  notifyListeners(data) {
    this.listeners.forEach(fn => {
      try { fn(data); } catch {}
    });
  }
}

export const offlineSyncManager = new OfflineSyncManager();

/**
 * @param {any} brain
 * @param {((msg: string) => void) | null} [onNotification]
 */
export function initOfflineSyncManager(brain, onNotification = null) {
  offlineSyncManager.init({ brain, onNotification });
  return offlineSyncManager;
}

/** @param {{ type: string; details?: Record<string, unknown>; vitalitySnapshot?: any }} params */
export function recordSimulationInteraction({ type, details = {}, vitalitySnapshot = null }) {
  return offlineSyncManager.recordInteraction({ type, details, vitalitySnapshot });
}

export function syncOfflineInteractionsNow() {
  return offlineSyncManager.syncNow();
}
