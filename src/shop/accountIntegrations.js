// System integracji e-kont, bramek platnosci sandbox oraz generatora adresow URL i webhookow

const ACCOUNT_STORAGE_KEY = 'mochi_e_account_state_v1';

export const PAYMENT_METHODS = {
  BLIK_SANDBOX: {
    id: 'blik_sandbox',
    name: 'Szybki Kod Demo (Offline Sandbox)',
    icon: '⚡',
    badge: 'Tryb Demo',
    description: 'Zatwierdź przymiarkę w lokalnej piaskownicy w 1 kliknięcie.'
  },
  CARD_SANDBOX: {
    id: 'card_sandbox',
    name: 'Kupon Przymiarki (Offline Sandbox)',
    icon: '💳',
    badge: 'Tryb Demo',
    description: 'Lokalny kupon testowy bez zewnętrznych bramek i opłat.'
  },
  STAR_CRYSTALS: {
    id: 'star_crystals',
    name: 'Portfel Gwiezdnych Kryształów',
    icon: '💎',
    badge: 'Wirtualne Saldo',
    description: 'Wykorzystaj kryształy zdobyte za eksplorację universum i akrobacje.'
  }
};

export const INTEGRATED_PLATFORMS = [
  {
    id: 'local_preview',
    name: 'Podgląd Akcesoriów 3D',
    icon: '🛍️',
    status: 'staging_ready',
    apiEndpoint: 'local://ekotone-demo/accessories',
    description: 'Lokalna synchronizacja akcesoriów 3D bez połączeń zewnętrznych.'
  },
  {
    id: 'sandbox_wallet',
    name: 'Portfel Kryształów Demo',
    icon: '💎',
    status: 'test_mode_active',
    apiEndpoint: 'local://ekotone-demo/crystals',
    description: 'Wirtualne saldo testowe działające w pełni offline.'
  }
];

class AccountIntegrationsEngine {
  constructor() {
    this.isSandbox = true;
    this.user = {
      name: 'Gwiezdny Podróżnik',
      email: 'znakhumbledrummer@gmail.com',
      avatarEmoji: '✨',
      starGemsBalance: 1250,
      loyaltyTier: 'Odkrywca Demo',
      ordersCount: 0
    };
    /** @type {Array<Record<string, any>>} */
    this.orders = [];
    /** @type {Array<Record<string, any>>} */
    this.webhookLogs = [];
    /** @type {Set<(engine: AccountIntegrationsEngine) => void>} */
    this.listeners = new Set();
    this.loadState();
  }

  loadState() {
    try {
      const saved = localStorage.getItem(ACCOUNT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.user) this.user = { ...this.user, ...parsed.user };
        if (parsed.orders) this.orders = parsed.orders;
        if (parsed.webhookLogs) this.webhookLogs = parsed.webhookLogs;
      }
    } catch {
      // Domyślne wartości
    }
  }

  saveState() {
    try {
      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify({
        user: this.user,
        orders: this.orders.slice(-50),
        webhookLogs: this.webhookLogs.slice(-30)
      }));
    } catch (e) {
      console.warn('Nie udało się zapisać konta w localStorage', e);
    }
    this.notify();
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this); } catch (err) { console.error(err); }
    });
  }

  /** @param {(engine: AccountIntegrationsEngine) => void} listener */
  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** @param {number} amount */
  addStarGems(amount) {
    this.user.starGemsBalance += amount;
    this.saveState();
  }

  // Symulacja złożenia zamówienia w trybie sandbox (wyłącznie wirtualne kryształy)
  /** @param {{ items: any[]; totalGems: number; paymentMethodId: string; customerNote?: string; deliveryAddress?: string }} params */
  processOrder({ items, totalGems, paymentMethodId, customerNote, deliveryAddress }) {
    const orderId = `DEMO-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    if (paymentMethodId === 'star_crystals') {
      if (this.user.starGemsBalance < totalGems) {
        return { success: false, reason: 'Niewystarczająca ilość Kryształów w portfelu!' };
      }
      this.user.starGemsBalance -= totalGems;
    }

    /** @type {Record<string, any>} */
    const methodMap = PAYMENT_METHODS;
    /** @type {Record<string, any>} */
    const newOrder = {
      orderId,
      createdAt: new Date().toISOString(),
      items,
      totalGems,
      paymentMethod: methodMap[paymentMethodId.toUpperCase()] || { id: paymentMethodId, name: paymentMethodId },
      status: 'Zrealizowane (Demo)',
      deliveryAddress: deliveryAddress || 'Przymiarka Cyfrowa 3D',
      customerNote: customerNote || '',
      isSandbox: true
    };

    this.orders.unshift(newOrder);
    this.user.ordersCount = this.orders.length;

    const earnedGems = Math.round((Number(totalGems) || 0) * 0.1);
    if (earnedGems > 0 && paymentMethodId !== 'star_crystals') {
      this.user.starGemsBalance += earnedGems;
      newOrder.earnedGems = earnedGems;
    }

    this.emitWebhookEvent('demo.order.completed', {
      orderId: newOrder.orderId,
      totalGems,
      itemsCount: items.length
    });

    this.saveState();
    return { success: true, order: newOrder };
  }

  // Emiter webhooków testowych (symulacja komunikacji z e-kontami zewnętrznymi)
  /**
   * @param {string} eventType
   * @param {Record<string, unknown>} payload
   */
  emitWebhookEvent(eventType, payload) {
    const logEntry = {
      id: `wh_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      event: eventType,
      payload,
      status: 200,
      response: 'OK (Sandbox Mock Receiver)'
    };
    this.webhookLogs.unshift(logEntry);
    this.saveState();
    return logEntry;
  }

  // Generator adresu URL i kodu Embed
  /**
   * @param {string | null} [productId]
   * @param {string | null} [category]
   * @param {string} [affiliateTag]
   */
  generateStoreUrl(productId = null, category = null, affiliateTag = 'partner_universe') {
    const baseUrl = window.location.origin + window.location.pathname;
    const params = new URLSearchParams();
    params.set('shop', 'open');
    if (category && category !== 'all') params.set('category', category);
    if (productId) params.set('product', productId);
    params.set('ref', affiliateTag);

    const fullUrl = `${baseUrl}?${params.toString()}`;
    const iframeSnippet = `<iframe src="${fullUrl}" width="100%" height="700px" style="border:none;border-radius:16px;box-shadow:0 20px 40px rgba(0,0,0,0.4);" allow="accelerometer; autoplay; encrypted-media; gyroscope;" loading="lazy"></iframe>`;

    return { fullUrl, iframeSnippet };
  }
}

export const accountEngine = new AccountIntegrationsEngine();
