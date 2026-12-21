// Modulowy silnik zarzadzania magazynami (Multi-Warehouse Engine)
import { PRODUCTS } from './products.js';
import { generateSafeId } from '../utils/safeId.js';

export const WAREHOUSES = {
  'WH-CENTRAL': {
    id: 'WH-CENTRAL',
    name: 'Magazyn Demo A (Studio 3D)',
    type: 'physical_fulfillment',
    location: 'Scena Studio A',
    deliveryTimeDays: 'Natychmiast (Demo)',
    active: true
  },
  'WH-EXPRESS': {
    id: 'WH-EXPRESS',
    name: 'Magazyn Demo B (Zasoby 3D)',
    type: 'regional_express',
    location: 'Scena Studio B',
    deliveryTimeDays: 'Natychmiast (Demo)',
    active: true
  },
  'WH-DIGITAL': {
    id: 'WH-DIGITAL',
    name: 'Lokalny Katalog Zasobów 3D',
    type: 'digital_instant',
    location: 'Przeglądarka (Offline Demo)',
    deliveryTimeDays: 'Natychmiast (0s)',
    active: true
  }
};

const STORAGE_KEY = 'mochi_warehouse_inventory_v1';

class WarehouseEngine {
  constructor() {
    /** @type {Record<string, Record<string, number>>} */
    this.inventory = {};
    /** @type {Record<string, { sku: string; warehouseId: string; qty: number; expiresAt: number; sessionId: string }>} */
    this.reservations = {};
    /** @type {Array<Record<string, unknown>>} */
    this.history = [];
    /** @type {Set<(inventory: Record<string, Record<string, number>>) => void>} */
    this.listeners = new Set();
    this.loadState();
  }

  loadState() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.inventory = parsed.inventory || {};
        this.history = parsed.history || [];
      } else {
        this.initDefaultInventory();
      }
    } catch {
      this.initDefaultInventory();
    }
    // Wyczyść ewentualne przedawnione rezerwacje
    this.cleanupExpiredReservations();
  }

  initDefaultInventory() {
    this.inventory = {
      // Akcesoria 3D (Wirtualny/Cyfrowy z nielimitowanym zapasem licencji lub pulą)
      '3D-CROWN-GOLD': { 'WH-DIGITAL': 9999, 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, minThreshold: 10 },
      '3D-AMULET-COSMIC': { 'WH-DIGITAL': 9999, 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, minThreshold: 10 },
      '3D-VISOR-CYBER': { 'WH-DIGITAL': 9999, 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, minThreshold: 10 },
      '3D-WINGS-VOID': { 'WH-DIGITAL': 9999, 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, minThreshold: 10 },

      // Produkty fizyczne (rzeczywiste ograniczone stany)
      'PHYS-PLUSH-01': { 'WH-CENTRAL': 38, 'WH-EXPRESS': 12, 'WH-DIGITAL': 0, minThreshold: 15 },
      'PHYS-HOODIE-NEON': { 'WH-CENTRAL': 24, 'WH-EXPRESS': 8, 'WH-DIGITAL': 0, minThreshold: 10 },
      'PHYS-CARD-NFC': { 'WH-CENTRAL': 65, 'WH-EXPRESS': 40, 'WH-DIGITAL': 0, minThreshold: 20 },

      // Licencje i assety cyfrowe
      'DIG-SHADERS-4K': { 'WH-DIGITAL': 850, 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, minThreshold: 50 },
      'DIG-OST-FLAC': { 'WH-DIGITAL': 1200, 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, minThreshold: 50 }
    };

    this.history.push({
      timestamp: new Date().toISOString(),
      action: 'SYSTEM_INIT',
      note: 'Inicjalizacja modułowego systemu stanów magazynowych (Wersja 1.0)'
    });

    this.saveState();
  }

  saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        inventory: this.inventory,
        history: this.history.slice(-100) // Zachowaj ostatnie 100 wpisów
      }));
    } catch (e) {
      console.warn('Nie udało się zapisać magazynu w localStorage', e);
    }
    this.notify();
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this.inventory); } catch (err) { console.error(err); }
    });
  }

  /** @param {(inventory: Record<string, Record<string, number>>) => void} listener */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  // Pobierz stan magazynowy produktu dla danego magazynu
  /**
   * @param {string} sku
   * @param {string | null} [warehouseId]
   */
  getStock(sku, warehouseId = null) {
    const item = this.inventory[sku];
    if (!item) return 0;
    if (warehouseId) {
      return item[warehouseId] || 0;
    }
    // Suma ze wszystkich magazynów
    return Object.keys(WAREHOUSES).reduce((acc, whId) => acc + (item[whId] || 0), 0);
  }

  // Rezerwacja sztuk na czas obecności w koszyku (15 minut)
  /**
   * @param {string} sku
   * @param {string} warehouseId
   * @param {number} qty
   * @param {string} [sessionId]
   */
  reserve(sku, warehouseId, qty, sessionId = 'guest') {
    const available = this.getStock(sku, warehouseId);
    if (available < qty) {
      return { success: false, reason: 'Brak wystarczającej ilości sztuk w wybranym magazynie' };
    }

    const reservationId = generateSafeId('res', 6);
    const expiresAt = Date.now() + 15 * 60 * 1000;

    this.inventory[sku][warehouseId] -= qty;
    this.reservations[reservationId] = { sku, warehouseId, qty, expiresAt, sessionId };

    this.history.push({
      timestamp: new Date().toISOString(),
      action: 'RESERVE',
      sku,
      warehouseId,
      qty,
      reservationId
    });

    this.saveState();
    return { success: true, reservationId, expiresAt };
  }

  // Zwolnienie rezerwacji (np. usunięcie z koszyka)
  /** @param {string} reservationId */
  releaseReservation(reservationId) {
    const res = this.reservations[reservationId];
    if (!res) return false;

    if (this.inventory[res.sku] && this.inventory[res.sku][res.warehouseId] !== undefined) {
      this.inventory[res.sku][res.warehouseId] += res.qty;
    }

    delete this.reservations[reservationId];
    this.saveState();
    return true;
  }

  // Potwierdzenie wydania towaru z magazynu (po finalizacji zakupu w sandbox)
  /** @param {Array<{ product: { sku: string; name: string; warehouse?: string }; preferredWarehouse?: string; quantity: number; reservationId?: string }>} cartItems */
  fulfillOrder(cartItems) {
    const orderLogs = [];
    for (const item of cartItems) {
      const sku = item.product.sku;
      const whId = item.preferredWarehouse || item.product.warehouse || 'WH-CENTRAL';
      const qty = item.quantity;

      // Jeśli był rezerwowany, zdejmij rezerwację (stan już obniżony)
      if (item.reservationId && this.reservations[item.reservationId]) {
        delete this.reservations[item.reservationId];
      } else {
        // Bezpośrednie wydanie
        if (this.inventory[sku] && this.inventory[sku][whId] !== undefined) {
          this.inventory[sku][whId] = Math.max(0, this.inventory[sku][whId] - qty);
        }
      }

      orderLogs.push({ sku, warehouseId: whId, qty, productName: item.product.name });
    }

    this.history.push({
      timestamp: new Date().toISOString(),
      action: 'ORDER_FULFILLED',
      items: orderLogs
    });

    this.saveState();
    return { success: true, logs: orderLogs };
  }

  // Przesunięcie międzymagazynowe (MM)
  /**
   * @param {string} sku
   * @param {string} fromWh
   * @param {string} toWh
   * @param {number} qty
   */
  transferStock(sku, fromWh, toWh, qty) {
    if (!this.inventory[sku] || (this.inventory[sku][fromWh] || 0) < qty) {
      return { success: false, reason: 'Niewystarczająca ilość w magazynie źródłowym' };
    }

    this.inventory[sku][fromWh] -= qty;
    this.inventory[sku][toWh] = (this.inventory[sku][toWh] || 0) + qty;

    this.history.push({
      timestamp: new Date().toISOString(),
      action: 'MM_TRANSFER',
      sku,
      fromWh,
      toWh,
      qty
    });

    this.saveState();
    return { success: true };
  }

  // Dostawa / Korekta magazynowa
  /**
   * @param {string} sku
   * @param {string} warehouseId
   * @param {number} deltaQty
   * @param {string} [reason]
   */
  adjustStock(sku, warehouseId, deltaQty, reason = 'Korekta inwentaryzacyjna') {
    if (!this.inventory[sku]) {
      this.inventory[sku] = { 'WH-CENTRAL': 0, 'WH-EXPRESS': 0, 'WH-DIGITAL': 0, minThreshold: 10 };
    }

    const current = this.inventory[sku][warehouseId] || 0;
    const newQty = Math.max(0, current + deltaQty);
    this.inventory[sku][warehouseId] = newQty;

    this.history.push({
      timestamp: new Date().toISOString(),
      action: deltaQty > 0 ? 'STOCK_DELIVERY' : 'STOCK_DEFECT',
      sku,
      warehouseId,
      deltaQty,
      reason
    });

    this.saveState();
    return { success: true, newQty };
  }

  // Ostrzeżenia o niskim stanie magazynowym
  getLowStockAlerts() {
    /** @type {Array<{ product: typeof PRODUCTS[number]; totalStock: number; minThreshold: number; isCritical: boolean }>} */
    const alerts = [];
    PRODUCTS.forEach(p => {
      const inv = this.inventory[p.sku];
      if (!inv) return;
      const total = this.getStock(p.sku);
      if (total <= (inv.minThreshold || 10)) {
        alerts.push({
          product: p,
          totalStock: total,
          minThreshold: inv.minThreshold || 10,
          isCritical: total === 0
        });
      }
    });
    return alerts;
  }

  cleanupExpiredReservations() {
    const now = Date.now();
    let changed = false;
    for (const [id, res] of Object.entries(this.reservations)) {
      if (res.expiresAt < now) {
        if (this.inventory[res.sku] && this.inventory[res.sku][res.warehouseId] !== undefined) {
          this.inventory[res.sku][res.warehouseId] += res.qty;
          changed = true;
        }
        delete this.reservations[id];
      }
    }
    if (changed) this.saveState();
  }
}

export const warehouseEngine = new WarehouseEngine();
