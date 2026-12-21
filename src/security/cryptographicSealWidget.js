// @ts-nocheck -- TODO: migrate to strict checkJs
// Designerska Pieczęć Kryptograficzna „ZNAK SOVEREIGN SEAL”
// Warstwowy medalion giloszowo-pryzmatyczny SVG z deterministycznym sigilem hasha SHA-256,
// pionową kolumną znaku wodnego ZWM2 oraz interaktywnym skanerem weryfikacji i stemplowania.

import { sovereignSignatureChain, computeSha256Hex } from './sovereignSignatureChain.js';
import { integrityCard } from './integrityCard.js';
import { ownerEnclave } from './ownerEnclave.js';

function escSeal(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generuje deterministyczną geometrię giloszową i wektorowy sigil z bieżącego skrótu SHA-256.
 */
export function buildSealGeometryFromHash(hashHex = '0x0000e60704e05056e2e19c71a3e8f420b75d') {
  const clean = String(hashHex || '').replace(/^0x/i, '').toLowerCase().padEnd(64, 'a');
  const bytes = [];
  for (let i = 0; i < 64; i += 2) {
    const parsed = parseInt(clean.slice(i, i + 2), 16);
    bytes.push(Number.isFinite(parsed) ? parsed : 165);
  }

  const cx = 100;
  const cy = 100;

  // 1. Rozeta giloszowa (krzywa harmoniczna sprzężona z bajtami hasha)
  const petalCount = 12 + (bytes[0] % 8);
  const amp = 4.5 + (bytes[1] / 255) * 4.5;
  const baseR = 72;
  const guillochePoints = [];
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const wave = Math.sin(t * petalCount + (bytes[2] / 255) * Math.PI) * amp
      + Math.cos(t * (petalCount * 2 - 3)) * (amp * 0.42);
    const r = baseR + wave;
    const x = cx + Math.cos(t) * r;
    const y = cy + Math.sin(t) * r;
    guillochePoints.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  const guillochePath = `${guillochePoints.join(' ')} Z`;

  // 2. Wewnętrzny sigil geometryczny (8-wierzchołkowy wielokąt + cięciwy kryptograficzne)
  const vertices = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const rad = 20 + (bytes[(i * 3 + 4) % 32] / 255) * 24;
    vertices.push({
      x: cx + Math.cos(angle) * rad,
      y: cy + Math.sin(angle) * rad
    });
  }
  const sigilPolygon = vertices.map((v, idx) => `${idx === 0 ? 'M' : 'L'}${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(' ') + ' Z';
  const sigilChords = vertices.map((v, idx) => {
    const next = vertices[(idx + 3) % vertices.length];
    return `<line x1="${v.x.toFixed(2)}" y1="${v.y.toFixed(2)}" x2="${next.x.toFixed(2)}" y2="${next.y.toFixed(2)}" />`;
  }).join('');

  // 3. Zegarowe znaczniki na zewnętrznej tarczy (24 podziałki kodowane bajtami)
  const ticks = [];
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const active = (bytes[i % bytes.length] & 1) === 1;
    const r1 = active ? 84 : 86;
    const r2 = active ? 92 : 90;
    const x1 = cx + Math.cos(angle) * r1;
    const y1 = cy + Math.sin(angle) * r1;
    const x2 = cx + Math.cos(angle) * r2;
    const y2 = cy + Math.sin(angle) * r2;
    ticks.push(`<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="seal-tick ${active ? 'is-active' : ''}" />`);
  }

  return {
    hashHex: clean.slice(0, 64),
    shortDigest: `${clean.slice(0, 8)}·${clean.slice(-6)}`,
    guillochePath,
    sigilPolygon,
    sigilChords,
    ticksSvg: ticks.join('')
  };
}

/**
 * Renderuje główną ekspozycyjną pieczęć kryptograficzną ZNAK SOVEREIGN SEAL (Karta Znak / Inspektor).
 */
export async function renderHeroCryptoSeal(containerEl, opts = {}) {
  if (!containerEl) return;

  const snap = sovereignSignatureChain.getSnapshot();
  const shard = integrityCard.getShardStatus();
  const headHash = snap.headBlock?.blockHash || shard.lastSignature || '0xgenesis';
  const geo = buildSealGeometryFromHash(headHash);
  const wmBlock = await sovereignSignatureChain.embedVerticalWatermarkBlock({
    commentPrefix: '//',
    target: opts.target || 'ekotone-seal-ui'
  });
  const wmChars = wmBlock.verticalStream.slice(0, 26).split('');

  const isAuthentic = shard.isAuthentic !== false;
  const variant = opts.compact ? 'seal-hero-compact' : 'seal-hero-full';

  containerEl.innerHTML = `
    <div class="seal-studio-card ${variant} ${isAuthentic ? 'is-authentic' : 'is-alert'}" data-seal-verified="${isAuthentic ? '1' : '0'}">
      <div class="seal-foil-sheen" aria-hidden="true"></div>
      <div class="seal-laser-beam" aria-hidden="true"></div>

      <div class="seal-studio-grid">
        <!-- Lewa kolumna: Interaktywny Medalion Giloszowy 3D -->
        <div class="seal-medallion-stage">
          <div class="seal-medallion-orb" title="ZNAK SOVEREIGN SEAL · Porusz kursorem, aby zobaczyć refleks holograficznej folii">
            <svg class="seal-svg-lattice" viewBox="0 0 200 200" role="img" aria-label="Pieczęć Kryptograficzna ZNAK">
              <defs>
                <radialGradient id="seal-core-grad-${geo.shortDigest.replace(/[^a-z0-9]/g, '')}" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stop-color="rgba(34, 211, 238, 0.34)" />
                  <stop offset="55%" stop-color="rgba(168, 85, 247, 0.14)" />
                  <stop offset="100%" stop-color="rgba(2, 6, 16, 0.92)" />
                </radialGradient>
                <linearGradient id="seal-gold-foil" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stop-color="#fde68a" />
                  <stop offset="45%" stop-color="#22d3ee" />
                  <stop offset="100%" stop-color="#34d399" />
                </linearGradient>
              </defs>

              <circle cx="100" cy="100" r="95" class="seal-ring-outer" fill="url(#seal-core-grad-${geo.shortDigest.replace(/[^a-z0-9]/g, '')})" />
              <g class="seal-ring-ticks">${geo.ticksSvg}</g>

              <g class="seal-orbit-cw">
                <circle cx="100" cy="100" r="80" class="seal-orbit-dashed" />
                <path d="${geo.guillochePath}" class="seal-guilloche-path" />
              </g>

              <g class="seal-orbit-ccw">
                <circle cx="100" cy="100" r="56" class="seal-orbit-inner" />
                <text class="seal-arc-text font-mono" x="100" y="34" text-anchor="middle">ZNAK · DUAL P-256 + P-384 · MIT</text>
              </g>

              <g class="seal-sigil-core">
                <path d="${geo.sigilPolygon}" class="seal-sigil-poly" />
                <g class="seal-sigil-chords">${geo.sigilChords}</g>
                <circle cx="100" cy="100" r="6" class="seal-sigil-nucleus" />
              </g>
            </svg>

            <div class="seal-badge-ribbon font-mono tabular-nums">
              <span class="seal-ribbon-dot"></span>
              <span>BLOK #${String(snap.headBlock?.seq ?? 0).padStart(3, '0')} · EP ${wmBlock.epoch}</span>
            </div>
          </div>
        </div>

        <!-- Środek: Metadane, Podpis Ciągły i Akcje Projektanckie -->
        <div class="seal-meta-column">
          <div class="seal-header-row">
            <div>
              <span class="seal-kicker font-mono">SOVEREIGN DUAL-SIGNATURE SEAL · MIT 2026</span>
              <h4 class="seal-title">Pieczęć Autentyczności „Znak” &amp; Podwójny Podpis P-256 / P-384</h4>
            </div>
            <span class="seal-status-stamp font-mono ${isAuthentic ? 'valid' : 'tampered'}" id="seal-hero-stamp">
              ${isAuthentic ? 'ZWERYFIKOWANA' : 'ALERT NARUSZENIA'}
            </span>
          </div>

          <div class="seal-specs-grid font-mono tabular-nums">
            <div class="seal-spec-cell">
              <span class="lbl">WŁAŚCICIEL</span>
              <strong class="val">ekotone-open-demo</strong>
            </div>
            <div class="seal-spec-cell">
              <span class="lbl">SIGIL HASHA HEAD</span>
              <strong class="val">${escSeal(geo.shortDigest)}</strong>
            </div>
            <div class="seal-spec-cell">
              <span class="lbl">ŁAŃCUCH BLOKÓW</span>
              <strong class="val">${snap.totalBlocks} bloków SHA-256</strong>
            </div>
            <div class="seal-spec-cell">
              <span class="lbl">SHARD HMAC ZNAK</span>
              <strong class="val">${shard.chainIndex} podpisanych</strong>
            </div>
          </div>

          <div class="seal-actions-bar">
            <button type="button" class="seal-cta-btn primary font-mono whitespace-nowrap shrink-0" data-seal-action="scan-stamp">
              ✦ Skanuj i Ostempluj Teraz
            </button>
            <button type="button" class="seal-cta-btn font-mono whitespace-nowrap shrink-0" data-seal-action="open-inspector">
              🛡️ Inspektor Pionu Kodu
            </button>
            ${opts.showWin11Btn !== false ? `
              <button type="button" class="seal-cta-btn font-mono whitespace-nowrap shrink-0" data-seal-action="open-win11">
                💠 Byt Win11
              </button>
            ` : ''}
          </div>
          <div class="seal-live-feedback font-mono" data-seal-feedback>
            Kolumna ZWM2 zakotwiczona w linii #${wmBlock.colIndex} · Podpis #1: ECDSA P-256 · Podpis #2: ${escSeal(snap.coAlgorithm || 'ECDSA-P384 + MIT')} · MIT SHA-256: ${escSeal((snap.mitLicenseSha256 || '').slice(0, 12))}…
          </div>
        </div>

        <!-- Prawa kolumna: Pionowa Nić ZWM2 (Znak Wodny w Pionie Kodu) -->
        <aside class="seal-vertical-dna" aria-label="Pionowa nić szyfrogramu ZWM2">
          <span class="seal-dna-head font-mono">ZWM2</span>
          <div class="seal-dna-spine font-mono">
            ${wmChars.map((ch, idx) => `<span class="seal-dna-char" style="--char-idx:${idx}">${escSeal(ch)}</span>`).join('')}
          </div>
          <span class="seal-dna-foot font-mono">COL#${wmBlock.colIndex}</span>
        </aside>
      </div>
    </div>
  `;

  const cardEl = containerEl.querySelector('.seal-studio-card');
  if (!cardEl) return;

  // Subtelna reakcja holograficznej folii na kursor (bez nadmiernego przesunięcia tekstu)
  cardEl.addEventListener('pointermove', (e) => {
    const rect = cardEl.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    cardEl.style.setProperty('--seal-px', `${(rx * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--seal-py', `${(ry * 100).toFixed(1)}%`);
    cardEl.style.setProperty('--seal-tilt-y', `${((rx - 0.5) * 6).toFixed(2)}deg`);
    cardEl.style.setProperty('--seal-tilt-x', `${((0.5 - ry) * 6).toFixed(2)}deg`);
  });

  cardEl.addEventListener('pointerleave', () => {
    cardEl.style.setProperty('--seal-tilt-x', '0deg');
    cardEl.style.setProperty('--seal-tilt-y', '0deg');
  });

  const feedbackEl = cardEl.querySelector('[data-seal-feedback]');
  const stampEl = cardEl.querySelector('#seal-hero-stamp');

  const scanBtn = cardEl.querySelector('[data-seal-action="scan-stamp"]');
  if (scanBtn) {
    scanBtn.addEventListener('click', async () => {
      cardEl.classList.add('is-scanning');
      if (feedbackEl) feedbackEl.textContent = 'Trwa laserowa weryfikacja SHA-256, ECDSA P-256 oraz kolumny pionowej ZWM2…';

      const digest = await computeSha256Hex(`SEAL_STAMP:${Date.now()}:${ownerEnclave.ownerProfile.creatorSignature}`);
      const [chainRes, shardRes, wmRes] = await Promise.all([
        sovereignSignatureChain.verifyFullChain(),
        integrityCard.verifyShardAuthenticity(),
        sovereignSignatureChain.extractAndVerifyVerticalWatermark(wmBlock.verticalBlockText)
      ]);

      await sovereignSignatureChain.recordSignedChange('sovereign_seal_stamp', 'Stempel Pieczęci Kryptograficznej ZNAK', {
        digest,
        chainValid: chainRes.isValid,
        shardAuthentic: shardRes.isAuthentic,
        wmValid: wmRes.valid,
        summary: `Pieczęć #${chainRes.totalBlocks + 1} (${digest.slice(0, 12)}…)`
      });

      setTimeout(() => {
        cardEl.classList.remove('is-scanning');
        cardEl.classList.add('just-stamped');
        setTimeout(() => cardEl.classList.remove('just-stamped'), 1200);
      }, 650);

      const allOk = chainRes.isValid && shardRes.isAuthentic && wmRes.valid;
      if (stampEl) {
        stampEl.textContent = allOk ? 'OSTEMPLOWANA ✓' : 'WYMAGA AUDYTU';
        stampEl.className = `seal-status-stamp font-mono ${allOk ? 'valid' : 'tampered'}`;
      }
      if (feedbackEl) {
        feedbackEl.textContent = allOk
          ? `Zweryfikowano ${chainRes.validLinks}/${chainRes.totalBlocks} bloków + HMAC + Pion ZWM2 · Zapisano nowy blok podpisu.`
          : `Wykryto niezgodność podczas audytu (łańcuch: ${chainRes.isValid}, HMAC: ${shardRes.isAuthentic}, pion: ${wmRes.valid}).`;
      }
      if (typeof opts.onStamped === 'function') {
        opts.onStamped({ allOk, digest, chainRes, shardRes });
      }
    });
  }

  const insBtn = cardEl.querySelector('[data-seal-action="open-inspector"]');
  if (insBtn && typeof opts.onOpenInspector === 'function') {
    insBtn.addEventListener('click', () => opts.onOpenInspector());
  }

  const winBtn = cardEl.querySelector('[data-seal-action="open-win11"]');
  if (winBtn && typeof opts.onOpenWin11 === 'function') {
    winBtn.addEventListener('click', () => opts.onOpenWin11());
  }
}

/**
 * Renderuje kompaktowy mini-medalion 4D w górnym pasku HUD z szufladą hover-expand.
 */
export function renderCompactCryptoSeal(containerEl, opts = {}) {
  if (!containerEl) return;
  const snap = sovereignSignatureChain.getSnapshot();
  const shard = integrityCard.getShardStatus();
  const headHash = snap.headBlock?.blockHash || shard.lastSignature || '0xgenesis';
  const geo = buildSealGeometryFromHash(headHash);
  const isOk = shard.isAuthentic !== false;

  containerEl.innerHTML = `
    <div class="hud-mini-seal-wrap ${isOk ? 'is-valid' : 'is-tampered'}" tabindex="0" role="group" aria-label="Pieczęć kryptograficzna Znak">
      <button type="button" class="hud-mini-seal-trigger" id="hud-mini-seal-btn" title="Pieczęć Kryptograficzna ZNAK · Najedź po szczegóły lub kliknij, aby otworzyć Inspektor">
        <svg class="hud-mini-seal-svg" viewBox="0 0 200 200" aria-hidden="true">
          <circle cx="100" cy="100" r="88" class="mini-seal-outer" />
          <path d="${geo.guillochePath}" class="mini-seal-guilloche" />
          <path d="${geo.sigilPolygon}" class="mini-seal-sigil" />
          <circle cx="100" cy="100" r="10" class="mini-seal-core" />
        </svg>
        <span class="hud-mini-seal-code font-mono tabular-nums">${snap.totalBlocks}·ZWM2</span>
      </button>

      <div class="hud-mini-seal-drawer" role="dialog" aria-label="Szczegóły pieczęci ZNAK">
        <div class="mini-seal-drawer-head">
          <span class="font-mono text-[9.5px] font-bold tracking-wider">ZNAK SOVEREIGN SEAL</span>
          <span class="mini-seal-pill font-mono ${isOk ? 'ok' : 'bad'}">${isOk ? 'AUTHENTIC' : 'ALERT'}</span>
        </div>
        <div class="mini-seal-drawer-rows font-mono tabular-nums">
          <div><span>Właściciel</span><strong>ekotone-open-demo</strong></div>
          <div><span>Head Hash</span><strong>${escSeal(geo.shortDigest)}</strong></div>
          <div><span>Łańcuch / HMAC</span><strong>${snap.totalBlocks} BL · ${shard.chainIndex} HMAC</strong></div>
        </div>
        <div class="mini-seal-drawer-actions">
          <button type="button" class="mini-seal-btn primary font-mono whitespace-nowrap shrink-0" data-mini-seal="stamp">✦ Stempluj</button>
          <button type="button" class="mini-seal-btn font-mono whitespace-nowrap shrink-0" data-mini-seal="inspector">🛡️ Pion Kodu</button>
          <button type="button" class="mini-seal-btn font-mono whitespace-nowrap shrink-0" data-mini-seal="card">💎 Karta</button>
        </div>
      </div>
    </div>
  `;

  const triggerBtn = containerEl.querySelector('#hud-mini-seal-btn');
  if (triggerBtn && typeof opts.onOpenInspector === 'function') {
    triggerBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      opts.onOpenInspector();
    });
  }

  containerEl.querySelector('[data-mini-seal="inspector"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typeof opts.onOpenInspector === 'function') opts.onOpenInspector();
  });

  containerEl.querySelector('[data-mini-seal="card"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (typeof opts.onOpenCreatorCard === 'function') opts.onOpenCreatorCard();
  });

  containerEl.querySelector('[data-mini-seal="stamp"]')?.addEventListener('click', async (e) => {
    e.stopPropagation();
    const btn = e.currentTarget;
    btn.textContent = '⏳…';
    const digest = await computeSha256Hex(`HUD_QUICK_SEAL:${Date.now()}:${ownerEnclave.ownerProfile.creatorSignature}`);
    await sovereignSignatureChain.recordSignedChange('hud_quick_seal', 'Szybki stempel pieczęci z paska HUD 4D', {
      digest,
      summary: `Stempel HUD (${digest.slice(0, 10)}…)`
    });
    if (typeof opts.onStamped === 'function') opts.onStamped(digest);
  });
}
