// @ts-nocheck -- TODO: migrate to strict checkJs
// Wewnętrzna przeglądarka internetowa Ekotone (Ekotone Integrated Web Browser)
// Zapewnia: Sandboxed Iframe, Backend CORS proxy reader, ekstrakcję wiedzy i koordynację z mózgiem AI

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafeHttpUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {}
  return '';
}

export class EkotoneBrowser {
  constructor({ onNavigate, onExtractKnowledge, onNotification }) {
    this.currentUrl = 'https://pl.wikipedia.org/wiki/Sztuczna_inteligencja';
    this.history = [];
    this.historyIndex = -1;
    this.currentViewMode = 'reader'; // 'reader' | 'iframe' | 'extract'
    this.currentData = null;
    this.isLoading = false;
    this.onNavigate = onNavigate;
    this.onExtractKnowledge = onExtractKnowledge;
    this.onNotification = onNotification;
    this.container = null;
  }

  mount(domElement) {
    if (!domElement) return;
    this.container = domElement;
    this.render();
  }

  async navigateTo(url, saveHistory = true) {
    if (!url || !url.trim()) return;
    let target = url.trim();
    if (!target.startsWith('http://') && !target.startsWith('https://')) {
      // Jeśli użytkownik wpisał frazę do wyszukania zamiast linku, użyj wyszukiwania
      if (!target.includes('.')) {
        target = `https://pl.wikipedia.org/wiki/Specjalna:Szukaj?search=${encodeURIComponent(target)}`;
      } else {
        target = `https://${target}`;
      }
    }

    this.currentUrl = target;
    if (saveHistory) {
      if (this.historyIndex < this.history.length - 1) {
        this.history = this.history.slice(0, this.historyIndex + 1);
      }
      this.history.push(this.currentUrl);
      this.historyIndex = this.history.length - 1;
    }

    this.isLoading = true;
    this.updateControls();

    try {
      const res = await fetch('/api/browser/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: this.currentUrl })
      });
      const data = await res.json();
      if (data && data.success) {
        this.currentData = data;
        if (this.onNavigate) {
          this.onNavigate({ url: this.currentUrl, title: data.title, text: data.textContent });
        }
      } else {
        this.currentData = {
          url: this.currentUrl,
          title: 'Błąd wczytywania',
          textContent: data.error || 'Nie udało się pobrać witryny przez proxy.',
          status: 500
        };
      }
    } catch (err) {
      this.currentData = {
        url: this.currentUrl,
        title: 'Błąd sieci',
        textContent: `Wystąpił błąd podczas próby połączenia: ${err.message}`,
        status: 500
      };
    } finally {
      this.isLoading = false;
      this.renderContentPane();
      this.updateControls();
    }
  }

  goBack() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      this.navigateTo(this.history[this.historyIndex], false);
    }
  }

  goForward() {
    if (this.historyIndex < this.history.length - 1) {
      this.historyIndex++;
      this.navigateTo(this.history[this.historyIndex], false);
    }
  }

  setViewMode(mode) {
    if (['reader', 'iframe', 'extract'].includes(mode)) {
      this.currentViewMode = mode;
      this.renderContentPane();
    }
  }

  async triggerAIExtraction(userQuestion = '') {
    if (!this.currentData || !this.currentData.textContent) return null;
    this.setViewMode('extract');
    const extractPane = this.container.querySelector('#browser-extract-result');
    if (extractPane) {
      extractPane.innerHTML = '<div class="browser-extract-loading">🤖 Ekotone analizuje zawartość witryny...</div>';
    }

    try {
      const res = await fetch('/api/browser/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: this.currentUrl,
          title: this.currentData.title,
          textContent: this.currentData.textContent,
          userQuestion
        })
      });
      const json = await res.json();
      if (json && json.success) {
        if (extractPane) {
          const safeTitle = escapeHtml(this.currentData.title || this.currentUrl);
          const safeExtraction = escapeHtml(json.extraction || '').replace(/\n/g, '<br/>');
          extractPane.innerHTML = `
            <div class="browser-extract-card">
              <div class="extract-meta">
                <span class="extract-badge">EKOTONE AI INSIGHT</span>
                <span class="extract-url">${safeTitle}</span>
              </div>
              <div class="extract-body">${safeExtraction}</div>
            </div>
          `;
        }
        if (this.onExtractKnowledge) {
          this.onExtractKnowledge(json.extraction);
        }
        return json.extraction;
      }
    } catch (err) {
      if (extractPane) {
        extractPane.innerHTML = `<div class="browser-error">Błąd analizy AI: ${escapeHtml(err?.message || 'Nieznany błąd')}</div>`;
      }
    }
    return null;
  }

  render() {
    if (!this.container) return;
    this.container.innerHTML = `
      <div class="ekotone-browser-shell">
        <!-- Pasek nawigacji przeglądarki -->
        <div class="browser-toolbar">
          <div class="browser-nav-buttons">
            <button class="browser-btn" id="btn-browser-back" title="Wstecz">‹</button>
            <button class="browser-btn" id="btn-browser-forward" title="Dalej">›</button>
            <button class="browser-btn" id="btn-browser-refresh" title="Odśwież">↻</button>
          </div>

          <div class="browser-address-container">
            <span class="browser-lock-icon">🔒</span>
            <input type="text" class="browser-url-input" id="browser-url-bar" value="${escapeHtml(this.currentUrl)}" placeholder="Wpisz adres www lub szukaj w sieci..." />
            <button class="browser-go-btn" id="btn-browser-go">Przejdź</button>
          </div>

          <!-- Przełącznik widoków -->
          <div class="browser-mode-switcher">
            <button class="browser-mode-tab ${this.currentViewMode === 'reader' ? 'active' : ''}" data-mode="reader" title="Czytnik tekstu bez reklam">📖 Czytnik</button>
            <button class="browser-mode-tab ${this.currentViewMode === 'iframe' ? 'active' : ''}" data-mode="iframe" title="Bezpieczny podgląd w ramce">🖥️ Iframe</button>
            <button class="browser-mode-tab ${this.currentViewMode === 'extract' ? 'active' : ''}" data-mode="extract" title="Synteza i fakty dla Ekotone">✨ Ekstrakcja AI</button>
          </div>
        </div>

        <!-- Szybkie skróty witryn wiedzy -->
        <div class="browser-bookmarks-bar">
          <button class="bookmark-chip" data-url="https://pl.wikipedia.org/wiki/Sztuczna_inteligencja">🧠 AI Wikipedia</button>
          <button class="bookmark-chip" data-url="https://pl.wikipedia.org/wiki/Kosmologia">🌌 Kosmologia</button>
          <button class="bookmark-chip" data-url="https://pl.wikipedia.org/wiki/Biofizyka">🧬 Biofizyka</button>
          <button class="bookmark-chip" data-url="https://threejs.org">🎨 Three.js</button>
        </div>

        <!-- Główna strefa wyświetlania zawartości -->
        <div class="browser-viewport-frame" id="browser-viewport">
          <div class="browser-placeholder-state">
            <p>Wpisz adres lub wybierz zakładkę, aby Ekotone pobrał treść.</p>
          </div>
        </div>
      </div>
    `;

    this.bindEvents();
    if (this.currentUrl) {
      this.navigateTo(this.currentUrl, true);
    }
  }

  bindEvents() {
    const urlInput = this.container.querySelector('#browser-url-bar');
    const goBtn = this.container.querySelector('#btn-browser-go');
    const backBtn = this.container.querySelector('#btn-browser-back');
    const forwardBtn = this.container.querySelector('#btn-browser-forward');
    const refreshBtn = this.container.querySelector('#btn-browser-refresh');

    goBtn.addEventListener('click', () => {
      this.navigateTo(urlInput.value);
    });

    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.navigateTo(urlInput.value);
      }
    });

    backBtn.addEventListener('click', () => this.goBack());
    forwardBtn.addEventListener('click', () => this.goForward());
    refreshBtn.addEventListener('click', () => this.navigateTo(this.currentUrl, false));

    const modeTabs = this.container.querySelectorAll('.browser-mode-tab');
    modeTabs.forEach(tab => {
      tab.addEventListener('click', (e) => {
        const mode = e.currentTarget.getAttribute('data-mode');
        modeTabs.forEach(t => t.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.setViewMode(mode);
      });
    });

    const bookmarks = this.container.querySelectorAll('.bookmark-chip');
    bookmarks.forEach(bm => {
      bm.addEventListener('click', (e) => {
        const url = e.currentTarget.getAttribute('data-url');
        if (url) {
          urlInput.value = url;
          this.navigateTo(url);
        }
      });
    });
  }

  updateControls() {
    if (!this.container) return;
    const backBtn = this.container.querySelector('#btn-browser-back');
    const forwardBtn = this.container.querySelector('#btn-browser-forward');
    const urlInput = this.container.querySelector('#browser-url-bar');

    if (backBtn) backBtn.disabled = this.historyIndex <= 0;
    if (forwardBtn) forwardBtn.disabled = this.historyIndex >= this.history.length - 1;
    if (urlInput) urlInput.value = this.currentUrl;
  }

  renderContentPane() {
    const viewport = this.container.querySelector('#browser-viewport');
    if (!viewport) return;

    if (this.isLoading) {
      viewport.innerHTML = `
        <div class="browser-loading-spinner">
          <div class="spinner-ring"></div>
          <p>Ekotone pobiera zasoby z sieci (${escapeHtml(this.currentUrl)})...</p>
        </div>
      `;
      return;
    }

    if (!this.currentData) {
      viewport.innerHTML = `<div class="browser-empty-state">Brak załadowanej witryny.</div>`;
      return;
    }

    if (this.currentViewMode === 'reader') {
      viewport.innerHTML = `
        <div class="browser-reader-container">
          <div class="reader-header">
            <h2 class="reader-title">${escapeHtml(this.currentData.title || 'Bez tytułu')}</h2>
            <div class="reader-meta">
              <span>Źródło: ${escapeHtml(this.currentData.url)}</span>
              <span>·</span>
              <span>Długość: ${this.currentData.textContent ? this.currentData.textContent.length : 0} znaków</span>
            </div>
            <button class="reader-summarize-btn" id="btn-reader-ai-summarize">
              ✨ Niech Ekotone omówi ten artykuł na głos
            </button>
          </div>
          <div class="reader-article-body">
            ${this.formatReadableText(this.currentData.textContent)}
          </div>
        </div>
      `;

      const summarizeBtn = viewport.querySelector('#btn-reader-ai-summarize');
      if (summarizeBtn) {
        summarizeBtn.addEventListener('click', () => {
          this.triggerAIExtraction('Przygotuj zwięzłe omówienie tego artykułu dla rozmowy z użytkownikiem.');
        });
      }
    } else if (this.currentViewMode === 'iframe') {
      const safeIframeUrl = getSafeHttpUrl(this.currentUrl) || 'about:blank';
      viewport.innerHTML = `
        <div class="browser-iframe-container">
          <iframe
            src="${escapeHtml(safeIframeUrl)}"
            sandbox="allow-scripts allow-same-origin allow-forms"
            class="browser-sandboxed-frame"
            title="Ekotone Browser Sandbox">
          </iframe>
          <div class="browser-iframe-notice">
            <span>Niektóre strony mogą blokować osadzanie w ramce ze względów bezpieczeństwa (X-Frame-Options). Jeśli strona jest pusta, przełącz na tryb „📖 Czytnik”.</span>
          </div>
        </div>
      `;
    } else if (this.currentViewMode === 'extract') {
      viewport.innerHTML = `
        <div class="browser-extract-container" id="browser-extract-result">
          <div class="browser-extract-actions">
            <button class="btn-refresh-extract" id="btn-refresh-extract-action">🔄 Odśwież analizę faktów</button>
          </div>
          <div class="browser-extract-card">
            <div class="extract-meta">
              <span class="extract-badge">EKOTONE WIEDZA</span>
              <span class="extract-url">${escapeHtml(this.currentData.title || this.currentUrl)}</span>
            </div>
            <div class="extract-body">
              Kliknij poniżej lub zapytaj Ekotone, aby wyodrębnił kluczowe fakty z tej strony.
            </div>
          </div>
        </div>
      `;

      const refreshExtBtn = viewport.querySelector('#btn-refresh-extract-action');
      if (refreshExtBtn) {
        refreshExtBtn.addEventListener('click', () => {
          this.triggerAIExtraction();
        });
      }
      this.triggerAIExtraction();
    }
  }

  formatReadableText(rawText) {
    if (!rawText) return '<p>Brak tekstu na stronie.</p>';
    const paragraphs = rawText.split(/\n\s*\n|\.\s{2,}/).filter(p => p.trim().length > 30);
    if (paragraphs.length === 0) {
      return `<p>${escapeHtml(rawText.slice(0, 3000))}</p>`;
    }
    return paragraphs.slice(0, 25).map(p => `<p>${escapeHtml(p.trim())}.</p>`).join('');
  }
}
