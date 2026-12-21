// SpeechBubble3D — Dynamiczny Dymek Mowy 3D w Przestrzeni Ekranu
// Rzutuje współrzędne 3D głowy stworka Ekotone na przestrzeń 2D (project(camera)),
// pozycjonując pływający dymek mowy ze wskaźnikiem fali i poziomem ewolucji.

import { getLang } from '../config/i18n.js';

/** @param {{ onMicClick?: () => void; onStudioClick?: () => void }} [options] */
export function createSpeechBubble3D(options = {}) {
  let bubbleEl = document.getElementById('ekotone-speech-bubble-3d');
  if (bubbleEl) {
    bubbleEl.remove();
  }

  bubbleEl = document.createElement('div');
  bubbleEl.id = 'ekotone-speech-bubble-3d';
  bubbleEl.className = 'speech-bubble-3d';
  bubbleEl.setAttribute('role', 'status');
  bubbleEl.setAttribute('aria-live', 'polite');
  bubbleEl.hidden = true;

  bubbleEl.innerHTML = `
    <div class="bubble-tail"></div>
    <div class="bubble-header">
      <span class="bubble-badge font-mono"></span>
      <div class="bubble-header-actions">
        <button type="button" class="bubble-action-btn btn-bubble-mic" title="Mów przez mikrofon" aria-label="Mikrofon">🎙️</button>
        <button type="button" class="bubble-action-btn btn-bubble-studio" title="Otwórz Studio Mowy" aria-label="Studio Mowy">⚙️</button>
        <span class="bubble-wave-indicator" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
      </div>
    </div>
    <div class="bubble-content"></div>
  `;

  document.body.appendChild(bubbleEl);

  const badgeEl = bubbleEl.querySelector('.bubble-badge');
  const contentEl = bubbleEl.querySelector('.bubble-content');
  const micBtn = bubbleEl.querySelector('.btn-bubble-mic');
  const studioBtn = bubbleEl.querySelector('.btn-bubble-studio');

  if (micBtn && typeof options.onMicClick === 'function') {
    micBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      options.onMicClick?.();
    });
  }

  if (studioBtn && typeof options.onStudioClick === 'function') {
    studioBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      options.onStudioClick?.();
    });
  }
  let isVisible = false;
  /** @type {ReturnType<typeof setTimeout> | null} */
  let hideTimer = null;

  /**
   * @param {string} text
   * @param {{ levelTitle?: string }} [meta]
   */
  function showBubble(text, meta = {}) {
    if (!text || !bubbleEl) return;
    if (hideTimer) clearTimeout(hideTimer);

    const lang = getLang();
    const isEn = lang === 'en';
    const levelTitle = meta.levelTitle || (isEn ? 'Eco-Speech' : 'Eko-Mowa');

    if (badgeEl) {
      badgeEl.textContent = `Ekotone · ${levelTitle}`;
    }
    if (contentEl) {
      contentEl.textContent = text;
    }

    bubbleEl.hidden = false;
    bubbleEl.classList.add('is-visible');
    isVisible = true;

    // Automatyczne ukrycie po czasie proporcjonalnym do długości tekstu
    const displayDurationMs = Math.max(3200, Math.min(8000, text.length * 80 + 2000));
    hideTimer = setTimeout(() => {
      hideBubble();
    }, displayDurationMs);
  }

  function hideBubble() {
    if (hideTimer) clearTimeout(hideTimer);
    if (!bubbleEl) return;
    bubbleEl.classList.remove('is-visible');
    setTimeout(() => {
      if (!bubbleEl.classList.contains('is-visible')) {
        bubbleEl.hidden = true;
        isVisible = false;
      }
    }, 280);
  }

  /**
   * @param {number} screenX
   * @param {number} screenY
   * @param {boolean} [isBehindCamera]
   */
  function updatePosition(screenX, screenY, isBehindCamera = false) {
    if (!bubbleEl || bubbleEl.hidden || !isVisible) return;

    if (isBehindCamera || document.body.classList.contains('cinema-mode-active')) {
      bubbleEl.style.opacity = '0';
      bubbleEl.style.pointerEvents = 'none';
      return;
    }

    // Bezpieczne ograniczenie do obszaru okna przeglądarki
    const bubbleW = bubbleEl.offsetWidth || 260;
    const bubbleH = bubbleEl.offsetHeight || 80;
    const clampedX = Math.max(bubbleW * 0.5 + 16, Math.min(window.innerWidth - bubbleW * 0.5 - 16, screenX));
    const clampedY = Math.max(bubbleH + 24, Math.min(window.innerHeight - 80, screenY - 56));

    bubbleEl.style.transform = `translate3d(${Math.round(clampedX)}px, ${Math.round(clampedY)}px, 0px) translate(-50%, -100%)`;
    bubbleEl.style.opacity = '1';
  }

  return {
    show: showBubble,
    hide: hideBubble,
    isVisible: () => isVisible,
    updatePosition,
    dispose() {
      if (hideTimer) clearTimeout(hideTimer);
      bubbleEl?.remove();
    }
  };
}
