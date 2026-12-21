// @ts-nocheck -- TODO: migrate to strict checkJs
// Interfejs wtyczki sklepu, koszyka, zarzadzania magazynami i integracji URL
import { PRODUCTS, PRODUCT_CATEGORIES, getProductById, formatPrice } from './products.js';
import { warehouseEngine, WAREHOUSES } from './warehouseEngine.js';
import { accountEngine, PAYMENT_METHODS, INTEGRATED_PLATFORMS } from './accountIntegrations.js';
import { ownerEnclave } from '../security/ownerEnclave.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';

let storeContainer = null;
let currentTab = 'catalog'; // 'catalog' | 'cart' | 'warehouses' | 'urls' | 'account'
let currentCategory = PRODUCT_CATEGORIES.ALL;
let searchQuery = '';
let cart = []; // [ { product, quantity, preferredWarehouse, reservationId } ]
let blobCreatureRef = null;
let onNotificationCallback = null;
const STORE_AUTO_OPEN_KEY = 'ekotone_store_auto_open_v1';

function escHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function initStoreUI({ blobCreature, onNotification }) {
  blobCreatureRef = blobCreature;
  onNotificationCallback = onNotification;

  // Zaladuj zapisany koszyk jesli istnieje
  try {
    const savedCart = localStorage.getItem('mochi_cart_state');
    if (savedCart) {
      const parsed = JSON.parse(savedCart);
      // Odtworz referencje do obiektow produktow
      cart = parsed.map(item => ({
        ...item,
        product: getProductById(item.product.id) || item.product
      })).filter(item => !!item.product);
    }
  } catch {
    cart = [];
  }

  createStoreDom();
  createFloatingStoreButton();

  const syncPublicGate = () => {
    const unlocked = publicReleasePolicy.isFeatureUnlocked('shopWarehouse');
    const floatBtn = document.getElementById('floating-store-btn');
    if (floatBtn) {
      floatBtn.style.display = unlocked ? '' : 'none';
    }
    if (!unlocked && isStoreOpen()) {
      closeStore();
    }
  };
  syncPublicGate();
  publicReleasePolicy.subscribe(syncPublicGate);

  // Subskrybuj aktualizacje silnikow
  warehouseEngine.subscribe(() => {
    updateBadge();
    if (isStoreOpen() && (currentTab === 'warehouses' || currentTab === 'catalog')) {
      renderCurrentTab();
    }
  });

  accountEngine.subscribe(() => {
    if (isStoreOpen() && (currentTab === 'account' || currentTab === 'urls')) {
      renderCurrentTab();
    }
  });

  if (publicReleasePolicy.isFeatureUnlocked('shopWarehouse')) {
    handleUrlQuery();
  }
}

function saveCart() {
  try {
    localStorage.setItem('mochi_cart_state', JSON.stringify(cart));
  } catch (e) {
    console.warn('Nie udalo sie zapisac koszyka', e);
  }
  updateBadge();
}

function notify(text) {
  if (onNotificationCallback) {
    onNotificationCallback(text);
  }
}

// Sprawdzenie i obsluga parametrow w URL (?shop=open&product=...&category=...)
export function handleUrlQuery() {
  const urlParams = new URLSearchParams(window.location.search);
  const shopParam = urlParams.get('shop');
  const productParam = urlParams.get('product');
  const categoryParam = urlParams.get('category');

  if (shopParam === 'open' || productParam || categoryParam) {
    if (categoryParam && Object.values(PRODUCT_CATEGORIES).includes(categoryParam)) {
      currentCategory = categoryParam;
    }
    openStore({
      tab: 'catalog',
      category: currentCategory,
      productId: productParam
    });

    if (productParam) {
      const targetProd = getProductById(productParam);
      if (targetProd && targetProd.is3DItem && blobCreatureRef) {
        blobCreatureRef.equipAccessory(targetProd.id);
        notify(`Przymierzono z linku URL: ${targetProd.name}`);
      }
    }
  }
}

function createFloatingStoreButton() {
  if (document.getElementById('floating-store-btn')) return;

  const btn = document.createElement('button');
  btn.id = 'floating-store-btn';
  btn.className = 'floating-store-trigger';
  btn.setAttribute('title', 'Otwórz Wtyczkę Sklepu i Magazyny');
  btn.innerHTML = `
    <span class="store-btn-icon">🛍️</span>
    <span class="store-btn-text">Sklep & Magazyny</span>
    <span class="store-cart-badge" id="store-cart-badge">0</span>
  `;

  btn.addEventListener('click', () => {
    toggleStore();
  });

  document.body.appendChild(btn);
  updateBadge();
}

function updateBadge() {
  const badge = document.getElementById('store-cart-badge');
  const count = cart.reduce((acc, item) => acc + item.quantity, 0);
  if (badge) {
    badge.textContent = count;
    badge.style.display = count > 0 ? 'inline-flex' : 'none';
  }
}

function createStoreDom() {
  if (storeContainer) return;

  storeContainer = document.createElement('div');
  storeContainer.id = 'mochi-store-overlay';
  storeContainer.className = 'store-overlay store-hidden';

  let autoOpenChecked = true;
  try {
    autoOpenChecked = localStorage.getItem(STORE_AUTO_OPEN_KEY) !== '0';
  } catch {}

  storeContainer.innerHTML = `
    <div class="store-backdrop" id="store-backdrop"></div>
    <div class="store-drawer" id="store-drawer">
      <!-- Pasek gorny / Header -->
      <div class="store-header">
        <div class="store-title-area">
          <div class="store-logo-row">
            <span class="store-logo-icon">🌌</span>
            <h2 class="store-title">Mochi-Puff Store & Hub</h2>
            <span class="store-sandbox-tag">🔓 TRYB OTWARTYCH TESTÓW · ODBLOKOWANY</span>
          </div>
          <p class="store-subtitle">Hybrydowy sklep 3D, modułowe magazyny, e-konta i generator linków URL</p>
        </div>
        <div class="store-header-actions">
          <label class="store-auto-open-label" title="Automatycznie otwieraj Sklep przy uruchomieniu aplikacji">
            <input type="checkbox" id="store-auto-open-toggle" ${autoOpenChecked ? 'checked' : ''} />
            <span>Otwieraj na starcie</span>
          </label>
          <button class="store-action-btn" id="store-expand-btn" title="Powiększ na pełny ekran">⛶</button>
          <button class="store-action-btn store-close-btn" id="store-close-btn" title="Zamknij (Esc)">✕</button>
        </div>
      </div>

      <!-- Zakladki glowne nawigacji -->
      <div class="store-nav-tabs">
        <button class="store-tab active" data-tab="catalog">🛍️ Katalog Produktów</button>
        <button class="store-tab" data-tab="cart">🛒 Koszyk (<span id="store-tab-cart-count">0</span>)</button>
        <button class="store-tab" data-tab="warehouses">📦 Magazyny & Logistyka</button>
        <button class="store-tab" data-tab="urls">🔗 Generator URL & Embed</button>
        <button class="store-tab" data-tab="account">👤 E-Konta & Płatności</button>
      </div>

      <!-- Glowna zawartosc wybranej zakladki -->
      <div class="store-content" id="store-content-area">
        <!-- Generowane dynamicznie w zaleznosci od zakladki -->
      </div>
    </div>
  `;

  document.body.appendChild(storeContainer);

  // Zdarzenia zamykania i zakladek
  document.getElementById('store-close-btn').addEventListener('click', closeStore);
  document.getElementById('store-backdrop').addEventListener('click', closeStore);
  document.getElementById('store-expand-btn').addEventListener('click', toggleExpandStore);
  document.getElementById('store-auto-open-toggle')?.addEventListener('change', (e) => {
    try {
      localStorage.setItem(STORE_AUTO_OPEN_KEY, e.target.checked ? '1' : '0');
    } catch {}
    notify(e.target.checked ? 'Sklep będzie otwierany automatycznie przy starcie.' : 'Wyłączono auto-otwieranie sklepu przy starcie.');
  });

  storeContainer.querySelectorAll('.store-tab').forEach(tabBtn => {
    tabBtn.addEventListener('click', (e) => {
      const tab = e.currentTarget.getAttribute('data-tab');
      switchTab(tab);
    });
  });

  // Skrot klawiszowy Escape
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isStoreOpen()) {
      closeStore();
    }
  });
}

function toggleExpandStore() {
  const drawer = document.getElementById('store-drawer');
  if (drawer) {
    drawer.classList.toggle('store-fullscreen');
  }
}

export function openStore(options = {}) {
  if (!publicReleasePolicy.isFeatureUnlocked('shopWarehouse')) {
    notify('Moduł Sklepu i Magazynów jest zablokowany w Edycji Publicznej GitHub.');
    return;
  }
  if (!storeContainer) createStoreDom();
  storeContainer.classList.remove('store-hidden');
  storeContainer.classList.add('store-visible');

  if (options.tab) currentTab = options.tab;
  if (options.category) currentCategory = options.category;

  switchTab(currentTab);
  updateBadge();
}

export function closeStore() {
  if (storeContainer) {
    storeContainer.classList.remove('store-visible');
    storeContainer.classList.add('store-hidden');
  }
}

export function toggleStore() {
  if (isStoreOpen()) {
    closeStore();
  } else {
    openStore();
  }
}

export function isStoreOpen() {
  return storeContainer && storeContainer.classList.contains('store-visible');
}

function switchTab(tab) {
  currentTab = tab;
  storeContainer.querySelectorAll('.store-tab').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute('data-tab') === tab);
  });
  const cartCountEl = document.getElementById('store-tab-cart-count');
  if (cartCountEl) {
    cartCountEl.textContent = cart.reduce((acc, item) => acc + item.quantity, 0);
  }
  renderCurrentTab();
}

function renderCurrentTab() {
  const area = document.getElementById('store-content-area');
  if (!area) return;

  switch (currentTab) {
    case 'catalog':
      renderCatalog(area);
      break;
    case 'cart':
      renderCart(area);
      break;
    case 'warehouses':
      renderWarehouses(area);
      break;
    case 'urls':
      renderUrlsAndEmbed(area);
      break;
    case 'account':
      renderAccountAndIntegrations(area);
      break;
  }
}

// -------------------------------------------------------------
// 1. ZAKLADKA: KATALOG PRODUKTOW
// -------------------------------------------------------------
function renderCatalog(container) {
  const filtered = PRODUCTS.filter(p => {
    const matchesCat = currentCategory === PRODUCT_CATEGORIES.ALL || p.category === currentCategory;
    const matchesQuery = !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.shortDesc.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesQuery;
  });

  const lowStockAlerts = warehouseEngine.getLowStockAlerts();

  container.innerHTML = `
    <div class="store-opentest-banner">
      <div class="store-opentest-info">
        <strong>🔓 Tryb Otwartych Testów Ekotone Aktywny</strong>
        <span>Wszystkie akcesoria 3D, magazyny, e-konta i funkcje specjalne są odblokowane. Saldo: <b>💎 ${accountEngine.user.starGemsBalance}</b></span>
      </div>
      <div class="store-opentest-actions">
        <button type="button" class="btn-store-test" id="store-test-add-gems">+500 💎 Kryształy</button>
        <button type="button" class="btn-store-test" id="store-test-equip-all">✨ Przymierz Wszystko 3D</button>
        <button type="button" class="btn-store-test" id="store-test-restock-all">📦 Uzupełnij Stany (+25)</button>
      </div>
    </div>

    <!-- Pasek filtrow i wyszukiwarki -->
    <div class="store-filter-bar">
      <div class="store-category-pills">
        <button class="cat-pill ${currentCategory === PRODUCT_CATEGORIES.ALL ? 'active' : ''}" data-cat="${PRODUCT_CATEGORIES.ALL}">Wszystko (${PRODUCTS.length})</button>
        <button class="cat-pill ${currentCategory === PRODUCT_CATEGORIES.CREATURE_3D ? 'active' : ''}" data-cat="${PRODUCT_CATEGORIES.CREATURE_3D}">✨ Akcesoria 3D</button>
        <button class="cat-pill ${currentCategory === PRODUCT_CATEGORIES.PHYSICAL ? 'active' : ''}" data-cat="${PRODUCT_CATEGORIES.PHYSICAL}">🧸 Produkty Fizyczne</button>
        <button class="cat-pill ${currentCategory === PRODUCT_CATEGORIES.DIGITAL ? 'active' : ''}" data-cat="${PRODUCT_CATEGORIES.DIGITAL}">💻 Licencje & Cyfrowe</button>
      </div>
      <div class="store-search-box">
        <input type="text" id="store-search-input" placeholder="Szukaj produktu, tagu..." value="${searchQuery}" />
        ${searchQuery ? '<button id="store-search-clear">✕</button>' : ''}
      </div>
    </div>

    ${lowStockAlerts.length > 0 ? `
      <div class="store-notice-strip">
        <span class="notice-icon">⚠️</span>
        <span class="notice-text">Uwaga logistyczna: ${lowStockAlerts.length} ${lowStockAlerts.length === 1 ? 'produkt ma' : 'produkty mają'} niski stan magazynowy! Sprawdź zakładkę Magazyny.</span>
      </div>
    ` : ''}

    <!-- Siatka produktow -->
    <div class="store-products-grid">
      ${filtered.map(product => {
        const totalStock = warehouseEngine.getStock(product.sku);
        const isOutOfStock = totalStock <= 0;
        const isEquipped = blobCreatureRef && blobCreatureRef.isAccessoryEquipped && blobCreatureRef.isAccessoryEquipped(product.id);

        return `
          <div class="product-card ${isOutOfStock ? 'out-of-stock' : ''}" data-id="${product.id}">
            <div class="product-card-visual bg-gradient-to-br ${product.gradient || 'from-slate-700 to-slate-900'}">
              <span class="product-badge">${product.badge || ''}</span>
              <span class="product-icon">${product.iconEmoji}</span>
              ${product.is3DItem ? '<span class="product-3d-tag">🎮 3D Real-Time</span>' : ''}
            </div>

            <div class="product-card-body">
              <div class="product-header-row">
                <h3 class="product-name">${product.name}</h3>
              </div>
              <p class="product-desc">${product.shortDesc}</p>

              <div class="product-stock-line">
                <span class="stock-indicator ${totalStock > 10 ? 'stock-ok' : totalStock > 0 ? 'stock-low' : 'stock-out'}"></span>
                <span class="stock-label">
                  ${totalStock > 0 ? `Stan: <strong>${totalStock} szt.</strong> (${product.warehouse})` : '<strong class="text-rose-400">Wyprzedano</strong>'}
                </span>
              </div>

              <div class="product-footer-row">
                <div class="product-price-box">
                  <span class="product-price-gems">💎 ${formatPrice(product.priceGems)}</span>
                </div>

                <div class="product-actions-btn-group">
                  ${product.is3DItem ? `
                    <button class="btn-try-on ${isEquipped ? 'equipped' : ''}" data-try="${product.id}" title="${isEquipped ? 'Zdejmij ze stworka' : 'Przymierz w czasie rzeczywistym'}">
                      ${isEquipped ? '✓ Założone' : '👁️ Przymierz 3D'}
                    </button>
                  ` : ''}
                  <button class="btn-add-cart" data-add="${product.id}" ${isOutOfStock ? 'disabled' : ''}>
                    ${isOutOfStock ? 'Brak' : '+ Koszyk'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;

  // Obsluga filtrow
  container.querySelectorAll('.cat-pill').forEach(btn => {
    btn.addEventListener('click', (e) => {
      currentCategory = e.currentTarget.getAttribute('data-cat');
      renderCurrentTab();
    });
  });

  const searchInput = container.querySelector('#store-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderCurrentTab();
    });
  }

  const clearBtn = container.querySelector('#store-search-clear');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchQuery = '';
      renderCurrentTab();
    });
  }

  // Obsluga Przymierz 3D
  container.querySelectorAll('[data-try]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const prodId = e.currentTarget.getAttribute('data-try');
      if (blobCreatureRef && blobCreatureRef.toggleAccessory) {
        const isNowEquipped = blobCreatureRef.toggleAccessory(prodId);
        const prod = getProductById(prodId);
        notify(isNowEquipped ? `✨ Przymierzono: ${prod.name}` : `Zdjęto: ${prod.name}`);
        renderCurrentTab();
      }
    });
  });

  // Obsluga Dodaj do koszyka
  container.querySelectorAll('[data-add]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const prodId = e.currentTarget.getAttribute('data-add');
      addToCart(prodId);
    });
  });

  // Szybkie przyciski trybu otwartych testów
  container.querySelector('#store-test-add-gems')?.addEventListener('click', () => {
    accountEngine.addStarGems(500);
    notify('💎 Dodano +500 Kryształów Testowych do Twojego portfela!');
    renderCurrentTab();
  });

  container.querySelector('#store-test-equip-all')?.addEventListener('click', () => {
    let equippedCount = 0;
    if (blobCreatureRef && blobCreatureRef.equipAccessory) {
      PRODUCTS.filter(p => p.is3DItem).forEach(p => {
        blobCreatureRef.equipAccessory(p.id);
        equippedCount++;
      });
      notify(`✨ Założono wszystkie ${equippedCount} akcesoria 3D na Ekotone!`);
      renderCurrentTab();
    } else {
      notify('Podgląd stworka 3D nie jest jeszcze aktywny w bieżącej scenie.');
    }
  });

  container.querySelector('#store-test-restock-all')?.addEventListener('click', () => {
    if (ownerEnclave.isEnclaveLocked()) {
      ownerEnclave.unlockForOpenTest();
    }
    PRODUCTS.forEach(p => {
      warehouseEngine.adjustStock(p.sku, p.warehouse || 'WH-CENTRAL', 25, 'Masowa dostawa testowa (Tryb Otwarty)');
    });
    notify('📦 Uzupełniono stany (+25 szt.) dla wszystkich produktów w magazynach!');
    renderCurrentTab();
  });
}

function addToCart(productId) {
  const product = getProductById(productId);
  if (!product) return;

  const totalStock = warehouseEngine.getStock(product.sku);
  if (totalStock <= 0) {
    notify(`Niestety produkt ${product.name} jest wyprzedany!`);
    return;
  }

  // Sprawdz czy produkt juz jest w koszyku
  const existing = cart.find(item => item.product.id === productId);
  if (existing) {
    if (existing.quantity + 1 > totalStock) {
      notify(`Osiągnięto maksymalny stan magazynowy (${totalStock} szt.) dla ${product.name}`);
      return;
    }
    existing.quantity += 1;
  } else {
    // Rezerwacja w magazynie
    const preferredWarehouse = product.warehouse || 'WH-CENTRAL';
    const reserveRes = warehouseEngine.reserve(product.sku, preferredWarehouse, 1);
    cart.push({
      product,
      quantity: 1,
      preferredWarehouse,
      reservationId: reserveRes.success ? reserveRes.reservationId : null
    });
  }

  saveCart();
  notify(`Dodano do koszyka: ${product.name}`);
  renderCurrentTab();
}

// -------------------------------------------------------------
// 2. ZAKLADKA: KOSZYK & KASA (CHECKOUT SANDBOX)
// -------------------------------------------------------------
function renderCart(container) {
  if (cart.length === 0) {
    container.innerHTML = `
      <div class="cart-empty-state">
        <span class="empty-cart-icon">🛒</span>
        <h3>Twój koszyk jest pusty</h3>
        <p>Przejrzyj nasze akcesoria 3D do przymierzenia na stworku, gadżety fizyczne lub licencje deweloperskie.</p>
        <button class="btn-primary" id="btn-browse-catalog">Przejdź do Katalogu</button>
      </div>
    `;
    const btn = container.querySelector('#btn-browse-catalog');
    if (btn) btn.addEventListener('click', () => switchTab('catalog'));
    return;
  }

  const subtotalGems = cart.reduce((acc, item) => acc + (item.product.priceGems * item.quantity), 0);
  const totalGems = subtotalGems;

  container.innerHTML = `
    <div class="cart-layout">
      <!-- Lista produktow w koszyku -->
      <div class="cart-items-column">
        <div class="cart-column-header">
          <h3>Pozycje w koszyku (${cart.reduce((a, b) => a + b.quantity, 0)})</h3>
          <button class="btn-link-danger" id="btn-clear-cart">Wyczyść koszyk</button>
        </div>

        <div class="cart-items-list">
          ${cart.map((item, index) => {
            const stockInWh = warehouseEngine.getStock(item.product.sku, item.preferredWarehouse);
            return `
              <div class="cart-item-row" data-index="${index}">
                <div class="cart-item-icon bg-gradient-to-br ${item.product.gradient || 'from-slate-700 to-slate-900'}">
                  ${item.product.iconEmoji}
                </div>

                <div class="cart-item-info">
                  <div class="cart-item-title-row">
                    <span class="cart-item-name">${item.product.name}</span>
                    <span class="cart-item-sku">${item.product.sku}</span>
                  </div>

                  <div class="cart-item-warehouse-picker">
                    <label>Realizacja z:</label>
                    <select class="cart-wh-select" data-index="${index}">
                      ${Object.values(WAREHOUSES).map(wh => `
                        <option value="${wh.id}" ${wh.id === item.preferredWarehouse ? 'selected' : ''}>
                          ${wh.name} (${wh.deliveryTimeDays}) - Dostępne: ${warehouseEngine.getStock(item.product.sku, wh.id)}
                        </option>
                      `).join('')}
                    </select>
                  </div>
                </div>

                <div class="cart-item-qty-controls">
                  <button class="qty-btn" data-action="dec" data-index="${index}">-</button>
                  <span class="qty-value">${item.quantity}</span>
                  <button class="qty-btn" data-action="inc" data-index="${index}">+</button>
                </div>

                <div class="cart-item-prices">
                  <span class="item-gems-total">💎 ${formatPrice(item.product.priceGems * item.quantity)}</span>
                </div>

                <button class="cart-item-remove" data-action="remove" data-index="${index}" title="Usuń z koszyka">✕</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Podsumowanie i kasa sandbox -->
      <div class="cart-summary-column">
        <div class="checkout-card">
          <div class="checkout-card-header">
            <h4>Podsumowanie Przymiarki</h4>
            <span class="sandbox-pill">DEMO SANDBOX</span>
          </div>

          <div class="checkout-calc-rows">
            <div class="calc-row">
              <span>Wartość akcesoriów:</span>
              <span>💎 ${formatPrice(subtotalGems)}</span>
            </div>
            <div class="calc-row">
              <span>Aktywacja w scenie 3D:</span>
              <span>Darmowa (Demo)</span>
            </div>
            <div class="calc-divider"></div>
            <div class="calc-row calc-row-total">
              <span>Razem (Kryształy Demo):</span>
              <span class="total-amount">💎 ${formatPrice(totalGems)}</span>
            </div>
          </div>

          <!-- Wybor trybu aktywacji testowej -->
          <div class="payment-method-selector">
            <label class="section-label">Tryb Przymiarki (Offline Sandbox):</label>
            <div class="payment-options">
              <label class="pay-option active">
                <input type="radio" name="pay_method" value="blik_sandbox" checked />
                <span class="pay-radio-custom"></span>
                <span class="pay-name">⚡ Szybki Kod Demo (Offline)</span>
              </label>
              <label class="pay-option">
                <input type="radio" name="pay_method" value="card_sandbox" />
                <span class="pay-radio-custom"></span>
                <span class="pay-name">💳 Kupon Przymiarki (Offline)</span>
              </label>
              <label class="pay-option">
                <input type="radio" name="pay_method" value="star_crystals" />
                <span class="pay-radio-custom"></span>
                <span class="pay-name">💎 Kryształy (Saldo: ${accountEngine.user.starGemsBalance})</span>
              </label>
            </div>
          </div>

          <div class="checkout-sandbox-banner">
            <span class="info-icon">ℹ️</span>
            <span>Żadne realne środki ani waluty nie są obsługiwane. Symulacja wyłącznie w kryształach demo.</span>
          </div>

          <button class="btn-checkout-submit" id="btn-submit-order">
            Zatwierdź w trybie demo (${formatPrice(totalGems)})
          </button>
        </div>
      </div>
    </div>
  `;

  // Obsluga ilosci w koszyku
  container.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const idx = parseInt(e.currentTarget.getAttribute('data-index'), 10);
      const action = e.currentTarget.getAttribute('data-action');
      const item = cart[idx];
      if (!item) return;

      if (action === 'remove') {
        if (item.reservationId) warehouseEngine.releaseReservation(item.reservationId);
        cart.splice(idx, 1);
      } else if (action === 'dec') {
        if (item.quantity > 1) {
          item.quantity -= 1;
        } else {
          if (item.reservationId) warehouseEngine.releaseReservation(item.reservationId);
          cart.splice(idx, 1);
        }
      } else if (action === 'inc') {
        const total = warehouseEngine.getStock(item.product.sku, item.preferredWarehouse);
        if (item.quantity + 1 <= total) {
          item.quantity += 1;
        } else {
          notify(`Brak większej ilości w wybranym magazynie (${total} szt.)`);
        }
      }
      saveCart();
      renderCurrentTab();
    });
  });

  // Obsluga zmiany magazynu
  container.querySelectorAll('.cart-wh-select').forEach(sel => {
    sel.addEventListener('change', (e) => {
      const idx = parseInt(e.target.getAttribute('data-index'), 10);
      if (cart[idx]) {
        cart[idx].preferredWarehouse = e.target.value;
        saveCart();
        renderCurrentTab();
      }
    });
  });

  // Czyszczenie koszyka
  const clearBtn = container.querySelector('#btn-clear-cart');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      cart.forEach(item => {
        if (item.reservationId) warehouseEngine.releaseReservation(item.reservationId);
      });
      cart = [];
      saveCart();
      notify('Koszyk został wyczyszczony.');
      renderCurrentTab();
    });
  }

  // Finalizacja przymiarki demo
  const submitBtn = container.querySelector('#btn-submit-order');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      const selectedPayMethod = container.querySelector('input[name="pay_method"]:checked')?.value || 'blik_sandbox';
      processOrderCheckout(selectedPayMethod, totalGems);
    });
  }
}

function processOrderCheckout(paymentMethodId, subtotalGems) {
  // Przetworzenie w silniku magazynowym
  const fulfillment = warehouseEngine.fulfillOrder(cart);
  if (!fulfillment.success) {
    notify(`Błąd realizacji zasobów: ${fulfillment.reason}`);
    return;
  }

  // Przetworzenie w silniku kont demo
  const orderRes = accountEngine.processOrder({
    items: [...cart],
    totalGems: subtotalGems,
    paymentMethodId,
    deliveryAddress: 'Scena Studio 3D (Offline Demo)'
  });

  if (!orderRes.success) {
    notify(`Błąd: ${orderRes.reason}`);
    return;
  }

  // Wyczysc koszyk
  cart = [];
  saveCart();

  notify(`🎉 Sukces! Złożono zamówienie ${orderRes.order.orderId} (Sandbox). Stany magazynowe zaktualizowane.`);

  // Przelacz na widok konta aby zobaczyc zamowienie
  switchTab('account');
}

// -------------------------------------------------------------
// 3. ZAKLADKA: MAGAZYNY & LOGISTYKA
// -------------------------------------------------------------
function renderWarehouses(container) {
  const alerts = warehouseEngine.getLowStockAlerts();
  const isLocked = ownerEnclave.isEnclaveLocked();

  container.innerHTML = `
    <div class="warehouses-dashboard">
      ${isLocked ? `
        <div class="store-opentest-banner">
          <div class="store-opentest-info">
            <strong>🔒 Enklawa Właściciela została ręcznie zaryglowana</strong>
            <span>Aby wykonywać dostawy i przesunięcia MM, odblokuj tryb testowy jednym kliknięciem.</span>
          </div>
          <div class="store-opentest-actions">
            <button type="button" class="btn-store-test" id="store-unlock-enclave-btn">🔓 Odblokuj Tryb Testowy (ROOT)</button>
          </div>
        </div>
      ` : ''}
      <div class="warehouse-top-stats">
        <div class="wh-stat-card">
          <span class="wh-stat-icon">🏢</span>
          <div class="wh-stat-info">
            <span class="wh-stat-val">3</span>
            <span class="wh-stat-lbl">Aktywne Magazyny</span>
          </div>
        </div>
        <div class="wh-stat-card">
          <span class="wh-stat-icon">📦</span>
          <div class="wh-stat-info">
            <span class="wh-stat-val">${PRODUCTS.length}</span>
            <span class="wh-stat-lbl">Zarządzanych SKU</span>
          </div>
        </div>
        <div class="wh-stat-card ${alerts.length > 0 ? 'card-warning' : ''}">
          <span class="wh-stat-icon">${alerts.length > 0 ? '⚠️' : '✅'}</span>
          <div class="wh-stat-info">
            <span class="wh-stat-val">${alerts.length}</span>
            <span class="wh-stat-lbl">Alerty o Brakach</span>
          </div>
        </div>
      </div>

      <!-- Tabela magazynow -->
      <div class="wh-locations-grid">
        ${Object.values(WAREHOUSES).map(wh => {
          // Policz lączny stan sztuk fizycznych w danym magazynie
          const totalUnits = PRODUCTS.reduce((acc, p) => acc + (warehouseEngine.getStock(p.sku, wh.id) || 0), 0);
          return `
            <div class="wh-location-card">
              <div class="wh-location-header">
                <span class="wh-code">${wh.id}</span>
                <span class="wh-delivery-badge">🚚 ${wh.deliveryTimeDays}</span>
              </div>
              <h4 class="wh-name">${wh.name}</h4>
              <p class="wh-address">📍 ${wh.location}</p>
              <div class="wh-stock-gauge">
                <span>Łączny zapas w magazynie:</span>
                <strong>${totalUnits} sztuk</strong>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <!-- Tabela stanow magazynowych per SKU z szybka dostawa -->
      <div class="wh-inventory-table-card">
        <div class="wh-table-header">
          <h4>Stany Magazynowe Produktów (Live Inventory)</h4>
          <span class="wh-sync-indicator">⚡ Synchronizacja w czasie rzeczywistym</span>
        </div>

        <div class="wh-table-wrapper">
          <table class="wh-table">
            <thead>
              <tr>
                <th>Produkt / SKU</th>
                <th>Typ</th>
                <th>WH-CENTRAL</th>
                <th>WH-EXPRESS</th>
                <th>WH-DIGITAL</th>
                <th>Łącznie</th>
                <th>Akcje Magazynowe</th>
              </tr>
            </thead>
            <tbody>
              ${PRODUCTS.map(p => {
                const whCentral = warehouseEngine.getStock(p.sku, 'WH-CENTRAL');
                const whExpress = warehouseEngine.getStock(p.sku, 'WH-EXPRESS');
                const whDigital = warehouseEngine.getStock(p.sku, 'WH-DIGITAL');
                const total = whCentral + whExpress + whDigital;
                const isLow = total <= 10 && p.category !== PRODUCT_CATEGORIES.DIGITAL && !p.is3DItem;

                return `
                  <tr class="${isLow ? 'row-low-stock' : ''}">
                    <td>
                      <div class="table-product-cell">
                        <span class="cell-icon">${p.iconEmoji}</span>
                        <div>
                          <strong>${p.name}</strong>
                          <span class="cell-sku">${p.sku}</span>
                        </div>
                      </div>
                    </td>
                    <td><span class="cat-chip">${p.category}</span></td>
                    <td class="font-mono ${whCentral === 0 ? 'text-zinc-500' : ''}">${whCentral}</td>
                    <td class="font-mono ${whExpress === 0 ? 'text-zinc-500' : ''}">${whExpress}</td>
                    <td class="font-mono ${whDigital === 0 ? 'text-zinc-500' : ''}">${whDigital}</td>
                    <td>
                      <span class="badge-total-stock ${total > 15 ? 'badge-ok' : total > 0 ? 'badge-warn' : 'badge-danger'}">
                        ${total} szt.
                      </span>
                    </td>
                    <td>
                      <div class="wh-action-btns">
                        <button class="btn-sm btn-wh-restock" data-sku="${p.sku}" data-wh="${p.warehouse}" title="Zarejestruj nową dostawę (+10 sztuk)">
                          +10 Dostawa
                        </button>
                        ${p.category === PRODUCT_CATEGORIES.PHYSICAL ? `
                          <button class="btn-sm btn-wh-transfer" data-sku="${p.sku}" title="Przesunięcie międzymagazynowe MM (Centralny -> Ekspresowy)">
                            ⇄ MM
                          </button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Historia operacji magazynowych -->
      <div class="wh-history-card">
        <h4>Historia Ruchów Magazynowych (Dziennik Zdarzeń)</h4>
        <div class="wh-history-list">
          ${warehouseEngine.history.slice(-6).reverse().map(h => `
            <div class="wh-history-item">
              <span class="wh-history-time">${new Date(h.timestamp).toLocaleTimeString()}</span>
              <span class="wh-history-tag tag-${h.action}">${h.action}</span>
              <span class="wh-history-desc">${h.note || (h.sku ? `Produkt: ${h.sku} (${h.qty || h.deltaQty} szt.)` : 'Operacja koszyka')}</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  // Obsluga szybkiej dostawy (+10)
  container.querySelectorAll('.btn-wh-restock').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (ownerEnclave.isEnclaveLocked()) {
        notify('🔒 Skarbiec jest zaryglowany! Operacja magazynowa wymaga kodu PIN w Terminalu (wpisz: pin unlock).');
        return;
      }
      const sku = e.currentTarget.getAttribute('data-sku');
      const wh = e.currentTarget.getAttribute('data-wh') || 'WH-CENTRAL';
      warehouseEngine.adjustStock(sku, wh, 10, 'Dostawa bieżąca z fabryki');
      notify(`Zarejestrowano dostawę +10 sztuk dla SKU ${sku}`);
      renderCurrentTab();
    });
  });

  // Obsluga przesuniecia MM
  container.querySelectorAll('.btn-wh-transfer').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (ownerEnclave.isEnclaveLocked()) {
        notify('🔒 Skarbiec jest zaryglowany! Operacja MM wymaga uwierzytelnienia PINem właściciela.');
        return;
      }
      const sku = e.currentTarget.getAttribute('data-sku');
      const res = warehouseEngine.transferStock(sku, 'WH-CENTRAL', 'WH-EXPRESS', 5);
      if (res.success) {
        notify(`Wykonano dokument MM: 5 sztuk z WH-CENTRAL do WH-EXPRESS dla ${sku}`);
      } else {
        notify(`Błąd MM: ${res.reason}`);
      }
      renderCurrentTab();
    });
  });

  container.querySelector('#store-unlock-enclave-btn')?.addEventListener('click', () => {
    ownerEnclave.unlockForOpenTest();
    notify('🔓 Enklawa odblokowana w Trybie Otwartych Testów!');
    renderCurrentTab();
  });
}

// -------------------------------------------------------------
// 4. ZAKLADKA: GENERATOR ADRESOW URL & EMBED WIDGET
// -------------------------------------------------------------
function renderUrlsAndEmbed(container) {
  const sampleProduct = PRODUCTS[0];
  const { fullUrl, iframeSnippet } = accountEngine.generateStoreUrl(sampleProduct.id, 'all', 'partner_affiliate');

  container.innerHTML = `
    <div class="urls-dashboard">
      <div class="urls-intro-card">
        <div class="urls-intro-icon">🔗</div>
        <div>
          <h3>Generator Linków URL, Deep-Linking i Osadzanie (Embed)</h3>
          <p>Twórz bezpośrednie odnośniki do wtyczki sklepu, konkretnych produktów lub generuj kod iframe do wklejenia na dowolną stronę internetową czy bloga.</p>
        </div>
      </div>

      <!-- Konfigurator adresu URL -->
      <div class="url-builder-card">
        <h4>1. Skonfiguruj Docelowy Adres URL</h4>
        <div class="url-form-grid">
          <div class="form-field">
            <label>Wybierz Produkt do bezpośredniego otwarcia:</label>
            <select id="url-product-select">
              <option value="">-- Otwórz ogólny katalog --</option>
              ${PRODUCTS.map(p => `
                <option value="${p.id}" ${p.id === sampleProduct.id ? 'selected' : ''}>
                  ${p.iconEmoji} ${p.name} (💎 ${formatPrice(p.priceGems)})
                </option>
              `).join('')}
            </select>
          </div>

          <div class="form-field">
            <label>Kategoria startowa:</label>
            <select id="url-cat-select">
              <option value="all">Wszystkie kategorie</option>
              <option value="creature_3d">Tylko Akcesoria 3D</option>
              <option value="physical">Tylko Produkty Fizyczne</option>
              <option value="digital">Tylko Licencje Cyfrowe</option>
            </select>
          </div>

          <div class="form-field">
            <label>Identyfikator Partnera / Kampanii (Tag URL):</label>
            <input type="text" id="url-tag-input" value="universe_campaign_2026" />
          </div>
        </div>

        <!-- Wygenerowany bezposredni link -->
        <div class="url-output-block">
          <label>Bezpośredni adres URL (kliknij aby skopiować lub przetestować):</label>
          <div class="url-copy-row">
            <input type="text" id="generated-url-field" readonly value="${fullUrl}" />
            <button class="btn-copy" id="btn-copy-url">Kopiuj Link</button>
            <button class="btn-test" id="btn-test-url">Otwórz Link w tym oknie</button>
          </div>
        </div>

        <!-- Wygenerowany kod osadzenia (iFrame) -->
        <div class="url-output-block">
          <label>Kod Embed (iFrame Widget do wklejenia na zewn. stronę):</label>
          <div class="embed-code-row">
            <textarea id="generated-iframe-field" readonly rows="3">${iframeSnippet}</textarea>
            <button class="btn-copy" id="btn-copy-iframe">Kopiuj Kod</button>
          </div>
        </div>
      </div>

      <!-- Testowanie Webhookow pod adresy URL zewnetrznych platform -->
      <div class="webhooks-test-card">
        <div class="webhook-header">
          <h4>2. Konsola Webhooków (Integracje URL dla e-sklepów)</h4>
          <span class="sandbox-pill">SANDBOX WEBHOOK TESTER</span>
        </div>
        <p class="webhook-subdesc">Sprawdź wysyłkę powiadomień JSON do zewnętrznych systemów ERP / platform marketplace po zdarzeniach w sklepie.</p>

        <div class="webhook-actions-row">
          <button class="btn-sm btn-wh-trigger" data-event="inventory.low_stock">Symuluj Webhook: Niski stan (inventory.low_stock)</button>
          <button class="btn-sm btn-wh-trigger" data-event="order.created">Symuluj Webhook: Nowe zamówienie (order.created)</button>
          <button class="btn-sm btn-wh-trigger" data-event="tracking.shipped">Symuluj Webhook: Wysłano paczkę (tracking.shipped)</button>
        </div>

        <div class="webhook-logs-terminal">
          <div class="terminal-bar">
            <span>Dziennik Ostatnich Transmisji Webhooków (JSON Payload)</span>
            <span class="terminal-badge">PORT 443 HTTPS READY</span>
          </div>
          <div class="terminal-body" id="webhook-logs-body">
            ${accountEngine.webhookLogs.length === 0 ? `
              <div class="log-empty">Brak zarejestrowanych webhooków w tej sesji. Kliknij przycisk powyżej, aby wygenerować testowy payload.</div>
            ` : accountEngine.webhookLogs.map(l => `
              <div class="log-entry">
                <span class="log-time">[${new Date(l.timestamp).toLocaleTimeString()}]</span>
                <span class="log-event">${l.event}</span>
                <span class="log-status">${l.status} ${l.response}</span>
                <pre class="log-json">${JSON.stringify(l.payload, null, 2)}</pre>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  // Dynamiczne przeliczanie linku
  const updateGeneratedLink = () => {
    const prodVal = container.querySelector('#url-product-select')?.value || null;
    const catVal = container.querySelector('#url-cat-select')?.value || 'all';
    const tagVal = container.querySelector('#url-tag-input')?.value || 'partner';
    const res = accountEngine.generateStoreUrl(prodVal, catVal, tagVal);

    const urlField = container.querySelector('#generated-url-field');
    const iframeField = container.querySelector('#generated-iframe-field');
    if (urlField) urlField.value = res.fullUrl;
    if (iframeField) iframeField.value = res.iframeSnippet;
  };

  container.querySelector('#url-product-select')?.addEventListener('change', updateGeneratedLink);
  container.querySelector('#url-cat-select')?.addEventListener('change', updateGeneratedLink);
  container.querySelector('#url-tag-input')?.addEventListener('input', updateGeneratedLink);

  // Kopiowanie
  container.querySelector('#btn-copy-url')?.addEventListener('click', () => {
    const val = container.querySelector('#generated-url-field')?.value;
    if (val) {
      navigator.clipboard?.writeText(val);
      notify('Skopiowano adres URL sklepu do schowka!');
    }
  });

  container.querySelector('#btn-test-url')?.addEventListener('click', () => {
    const val = container.querySelector('#generated-url-field')?.value;
    if (val) {
      window.history.pushState({}, '', val);
      handleUrlQuery();
      notify('Zastosowano parametry URL w bieżącym oknie!');
    }
  });

  container.querySelector('#btn-copy-iframe')?.addEventListener('click', () => {
    const val = container.querySelector('#generated-iframe-field')?.value;
    if (val) {
      navigator.clipboard?.writeText(val);
      notify('Skopiowano kod embed iFrame do schowka!');
    }
  });

  // Obsluga przyciskow webhookow
  container.querySelectorAll('.btn-wh-trigger').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const evt = e.currentTarget.getAttribute('data-event');
      accountEngine.emitWebhookEvent(evt, {
        simulatedAt: new Date().toISOString(),
        shopUrl: window.location.origin,
        status: 'DISPATCHED_SANDBOX'
      });
      notify(`Wysłano testowy webhook: ${evt}`);
      renderCurrentTab();
    });
  });
}

// -------------------------------------------------------------
// 5. ZAKLADKA: E-KONTA & INTEGRACJE PLATNOSCI
// -------------------------------------------------------------
function renderAccountAndIntegrations(container) {
  const user = accountEngine.user;
  const orders = accountEngine.orders;

  container.innerHTML = `
    <div class="account-dashboard">
      <!-- Karta profilu uzytkownika -->
      <div class="user-profile-banner">
        <div class="user-avatar-sphere">${escHtml(user.avatarEmoji)}</div>
        <div class="user-profile-details">
          <div class="user-name-row">
            <h3>${escHtml(user.name)}</h3>
            <span class="user-tier-badge">🏆 ${escHtml(user.loyaltyTier)}</span>
          </div>
          <p class="user-email">📧 ${escHtml(user.email)} (Konto Połączone)</p>
          <div class="user-metrics-strip">
            <div class="user-metric">
              <span class="metric-val">💎 ${escHtml(user.starGemsBalance)}</span>
              <span class="metric-lbl">Portfel Kryształów</span>
            </div>
            <div class="user-metric">
              <span class="metric-val">${orders.length}</span>
              <span class="metric-lbl">Zrealizowanych Zamówień</span>
            </div>
            <div class="user-metric">
              <span class="metric-val">Aktywny</span>
              <span class="metric-lbl">Status Piaskownicy</span>
            </div>
          </div>
        </div>

        <button class="btn-top-up-gems" id="btn-free-gems" title="Odbierz darmowe kryształy na testy zakupów">+250 Darmowych Kryształów (Test)</button>
      </div>

      <!-- Polaczone E-Konta i Integracje E-commerce -->
      <div class="integrated-platforms-section">
        <div class="section-title-row">
          <h4>Połączone E-Konta & Bramki Zewnętrzne</h4>
          <span class="sandbox-pill">GOTOWE DO PRODUKCJI (STAGING)</span>
        </div>
        <p class="section-desc">Zgodnie z konfiguracją, wszystkie konektory są przygotowane pod klucz i oczekują na przełączenie z trybu testowego na produkcyjny.</p>

        <div class="platforms-grid">
          ${INTEGRATED_PLATFORMS.map(p => `
            <div class="platform-card">
              <div class="platform-icon-wrap">${escHtml(p.icon)}</div>
              <div class="platform-body">
                <div class="platform-title-row">
                  <strong>${escHtml(p.name)}</strong>
                  <span class="platform-status-badge ${escHtml(p.status)}">${p.status === 'test_mode_active' ? '● Aktywny Test' : '✓ Gotowy'}</span>
                </div>
                <p class="platform-desc">${escHtml(p.description)}</p>
                <code class="platform-endpoint">${escHtml(p.apiEndpoint)}</code>
              </div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Historia zrealizowanych zamowien -->
      <div class="orders-history-section">
        <div class="section-title-row">
          <h4>Historia Zamówień w Sesji (${orders.length})</h4>
        </div>

        ${orders.length === 0 ? `
          <div class="orders-empty-state">
            <p>Nie złożono jeszcze żadnego zamówienia. Przejdź do koszyka i przetestuj finalizację w sandboxie!</p>
          </div>
        ` : `
          <div class="orders-table-wrapper">
            <table class="orders-table">
              <thead>
                <tr>
                  <th>Numer Zamówienia</th>
                  <th>Data</th>
                  <th>Produkty</th>
                  <th>Kwota</th>
                  <th>Płatność</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${orders.map(ord => `
                  <tr>
                    <td><strong>${escHtml(ord.orderId)}</strong></td>
                    <td class="text-zinc-400 text-xs">${escHtml(new Date(ord.createdAt).toLocaleString())}</td>
                    <td>
                      <div class="order-items-snippet">
                        ${ord.items.map(it => `${escHtml(it.product.iconEmoji)} ${escHtml(it.product.name)} (x${Number(it.quantity) || 0})`).join(', ')}
                      </div>
                    </td>
                    <td class="font-bold text-amber-300">💎 ${escHtml(formatPrice(ord.totalGems))}</td>
                    <td><span class="pay-method-badge">${escHtml(ord.paymentMethod?.name || 'Demo Sandbox')}</span></td>
                    <td><span class="order-status-badge">${escHtml(ord.status)}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    </div>
  `;

  // Obsluga darmowych krysztalow do testow
  container.querySelector('#btn-free-gems')?.addEventListener('click', () => {
    accountEngine.addStarGems(250);
    notify('Dodano +250 Gwiezdnych Kryształów do Twojego portfela!');
    renderCurrentTab();
  });
}
