// @ts-nocheck -- TODO: migrate to strict checkJs
// Dziennik Ewolucji Głosu Ekotone + Projekcja Holograficzna 'Na Pulpicie' & Document Picture-in-Picture
// Wizualizuje Punkty Fonetyczne, rangę rozwoju, krzywe ewolucji prosodycznej oraz historię adaptacji intonacji do nowych pojęć.

import { voiceEngine } from './voiceEngine.js';
import { uiAutoFadeManager } from './uiAutoFadeManager.js';

const DESKTOP_POS_STORAGE_KEY = 'ekotone_evo_desktop_pos_v1';

let desktopWidgetEl = null;
let desktopCanvasRaf = null;
let desktopUnsubscribe = null;
let desktopPiPWindow = null;

function escapeEvoHtml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatEvoTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '--:--';
  }
}

function formatSigned(val, decimals = 2, suffix = '') {
  const n = Number(val) || 0;
  const fixed = decimals === 0 ? Math.round(n) : n.toFixed(decimals);
  return `${n > 0 ? '+' : ''}${fixed}${suffix}`;
}

/**
 * Generuje precyzyjny wykres naukowy SVG krzywych adaptacji prosodycznej w kolejnych epokach uczenia.
 */
export function renderProsodyEvolutionSvg(snapshot) {
  const curve = snapshot?.epochCurve || [];
  const width = 560;
  const height = 168;
  const padL = 34;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const series = [
    { key: 'curiosity', label: 'Ciekawość', color: '#22d3ee' },
    { key: 'warmth', label: 'Ciepło', color: '#fb7185' },
    { key: 'energy', label: 'Energia', color: '#f59e0b' },
    { key: 'resonance', label: 'Rezonans', color: '#34d399' }
  ];

  const count = curve.length;
  const xAt = (idx) => {
    if (count <= 1) return padL + plotW * 0.5;
    return padL + (idx / (count - 1)) * plotW;
  };
  const yAt = (pct) => {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    return padT + plotH - (clamped / 100) * plotH;
  };

  const gridLines = [20, 50, 80].map(val => {
    const y = yAt(val).toFixed(1);
    return `
      <line x1="${padL}" y1="${y}" x2="${width - padR}" y2="${y}" stroke="rgba(148,163,184,0.16)" stroke-dasharray="3 4" />
      <text x="${padL - 6}" y="${y}" text-anchor="end" dominant-baseline="middle" class="evoj-svg-axis font-mono">${val}%</text>
    `;
  }).join('');

  const pathsSvg = series.map(s => {
    if (count === 1) {
      const x = xAt(0).toFixed(1);
      const y = yAt(curve[0][s.key]).toFixed(1);
      return `<circle cx="${x}" cy="${y}" r="3.6" fill="${s.color}" />`;
    }
    const pts = curve.map((pt, i) => `${xAt(i).toFixed(1)},${yAt(pt[s.key]).toFixed(1)}`).join(' ');
    const lastPt = curve[count - 1];
    return `
      <polyline fill="none" stroke="${s.color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${pts}" />
      <circle cx="${xAt(count - 1).toFixed(1)}" cy="${yAt(lastPt[s.key]).toFixed(1)}" r="3.1" fill="${s.color}" />
    `;
  }).join('');

  const firstEpoch = curve[0]?.epoch ?? 0;
  const lastEpoch = curve[count - 1]?.epoch ?? 0;

  return `
    <svg class="evoj-chart-svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-label="Wykres ewolucji parametrów prosodycznych Ekotone">
      <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="rgba(2, 6, 15, 0.55)" stroke="rgba(148,163,184,0.18)" />
      ${gridLines}
      ${pathsSvg}
      <text x="${padL}" y="${height - 7}" class="evoj-svg-axis font-mono">Epoka #${firstEpoch}</text>
      <text x="${width - padR}" y="${height - 7}" text-anchor="end" class="evoj-svg-axis font-mono">Epoka #${lastEpoch}</text>
    </svg>
  `;
}

/**
 * Renderuje listę wpisów historii adaptacji intonacji do nowych pojęć.
 */
export function renderEvolutionTimelineHtml(snapshot, { filter = 'all', activePreviewId = null, previewStage = null } = {}) {
  const entries = (snapshot?.conceptAdaptations || []).filter(item => {
    if (filter === 'all') return true;
    return item.sourceKind === filter;
  });

  if (entries.length === 0) {
    return `
      <div class="evoj-empty">
        <strong>Brak wpisów w wybranym filtrze ewolucji</strong>
        <p>Porozmawiaj z Ekotone, zapytaj o nowe pojęcie lub kliknij przycisk treningu intonacji — każda adaptacja przyzna Punkty Fonetyczne i zapisze różnicę barwy Przed / Po.</p>
      </div>
    `;
  }

  return entries.slice(0, 32).map(item => {
    const isPreviewing = activePreviewId === item.id;
    const previewLabel = isPreviewing
      ? (previewStage === 'before' ? 'Odtwarzam: PRZED…' : previewStage === 'after' ? 'Odtwarzam: PO…' : 'Porównaj Przed / Po')
      : 'Porównaj Przed / Po';

    const kindLabel = item.sourceKind === 'concept'
      ? 'Nowe pojęcie'
      : item.sourceKind === 'training'
        ? 'Trening intonacji'
        : item.sourceKind === 'dialog'
          ? 'Adaptacja dialogu'
          : 'Rezonans dotykowy';

    return `
      <article class="evoj-entry ${isPreviewing ? 'is-previewing' : ''}" data-evoj-id="${escapeEvoHtml(item.id)}">
        <div class="evoj-entry-top">
          <div class="evoj-entry-title-group">
            <h5 class="evoj-entry-concept">${escapeEvoHtml(item.concept)}</h5>
            <div class="evoj-entry-meta font-mono tabular-nums">
              <span>${kindLabel}</span>
              <span aria-hidden="true">·</span>
              <span>Epoka #${item.epoch}</span>
              <span aria-hidden="true">·</span>
              <span>${formatEvoTime(item.timestamp)}</span>
            </div>
          </div>
          <span class="evoj-entry-points font-mono tabular-nums">+${item.pointsEarned} PF</span>
        </div>

        <p class="evoj-entry-reason">${escapeEvoHtml(item.reason)}</p>

        <div class="evoj-delta-strip font-mono tabular-nums">
          <span>Ton: ${Number(item.beforePitch || 1.25).toFixed(2)}x → <strong>${Number(item.afterPitch || 1.25).toFixed(2)}x</strong> (${formatSigned(item.pitchDelta, 2)})</span>
          <span aria-hidden="true">·</span>
          <span>Tempo: ${Number(item.beforeRate || 1.02).toFixed(2)}x → <strong>${Number(item.afterRate || 1.02).toFixed(2)}x</strong> (${formatSigned(item.rateDelta, 2)})</span>
          <span aria-hidden="true">·</span>
          <span>Formant: ${item.beforeFormantHz || 1100} → <strong>${item.afterFormantHz || 1100} Hz</strong> (${formatSigned(item.formantDeltaHz, 0, ' Hz')})</span>
        </div>

        <div class="evoj-entry-actions">
          <button type="button" class="evoj-btn-sm accent" data-evoj-compare="${escapeEvoHtml(item.id)}">${previewLabel}</button>
          <button type="button" class="evoj-btn-sm" data-evoj-ask="${escapeEvoHtml(item.concept)}">Omów pojęcie</button>
        </div>
      </article>
    `;
  }).join('');
}

/* ==========================================================================
   FLOATING DESKTOP PROJECTION ('NA PULPICIE') + DOCUMENT PICTURE-IN-PICTURE
   ========================================================================== */

function drawSpectroCanvas(canvas, snap, timeMs) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || 268;
  const h = canvas.clientHeight || 54;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Tło oscyloskopu spektralnego
  ctx.fillStyle = 'rgba(4, 9, 18, 0.85)';
  ctx.fillRect(0, 0, w, h);

  const bars = 28;
  const step = w / bars;
  const weights = snap?.weights || {};
  const speakingBoost = voiceEngine.isSpeaking ? 1.0 : 0.36;
  const pulseHz = snap?.confidence?.pulseHz || 1.1;
  const phase = (timeMs / 1000) * pulseHz * Math.PI * 2;

  for (let i = 0; i < bars; i++) {
    const norm = i / (bars - 1);
    const formantPeak = Math.exp(-Math.pow((norm - (weights.curiosity || 0.55)) * 3.1, 2));
    const harmonicWave = 0.5 + 0.5 * Math.sin(phase + i * 0.48);
    const barRatio = Math.min(0.95, Math.max(0.12, (0.2 + formantPeak * 0.45 + harmonicWave * 0.35) * speakingBoost));
    const barH = barRatio * (h - 10);
    const x = i * step + 2;
    const y = h - barH - 4;

    ctx.fillStyle = i % 3 === 0 ? '#a855f7' : (voiceEngine.isSpeaking ? '#22d3ee' : '#38bdf8');
    ctx.fillRect(x, y, Math.max(2, step - 3), barH);
  }

  // Linia bazowa obwiedni formantowej
  ctx.beginPath();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.88)';
  ctx.lineWidth = 1.4;
  for (let x = 0; x <= w; x += 6) {
    const t = x / w;
    const y = h * 0.48 + Math.sin(phase * 0.9 + t * Math.PI * 4) * (4 + (weights.resonance || 0.5) * 11 * speakingBoost);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function updateDesktopWidgetDOM() {
  const snap = voiceEngine.getEvolutionJournalSnapshot();
  const latest = snap.conceptAdaptations[0];

  if (desktopWidgetEl) {
    const ptsEl = desktopWidgetEl.querySelector('#evdesk-points');
    const rankEl = desktopWidgetEl.querySelector('#evdesk-rank');
    const progEl = desktopWidgetEl.querySelector('#evdesk-progress');
    const conceptEl = desktopWidgetEl.querySelector('#evdesk-latest-concept');
    const metricsEl = desktopWidgetEl.querySelector('#evdesk-metrics');
    const hideBtn = desktopWidgetEl.querySelector('#evdesk-btn-hidemenu');

    if (ptsEl) ptsEl.textContent = `${snap.phoneticPoints} PF`;
    if (rankEl) rankEl.textContent = `${snap.rank.code} · ${snap.rank.title}`;
    if (progEl) progEl.style.width = `${snap.rankProgressPct}%`;
    if (conceptEl) {
      conceptEl.textContent = latest
        ? `${latest.concept} (${formatSigned(latest.pitchDelta, 2)}p · ${formatSigned(latest.formantDeltaHz, 0, ' Hz')})`
        : 'Oczekuje na nowe pojęcie z dialogu';
    }
    if (metricsEl) {
      metricsEl.textContent = `Epoka #${snap.generationEpoch} · Pojęcia: ${snap.knownConceptsCount} · Pasmo ${snap.spectrum.fundamentalHz}-${snap.spectrum.formantCutoffHz} Hz`;
    }
    if (hideBtn) {
      hideBtn.textContent = uiAutoFadeManager.isFaded() ? 'Pokaż Menu [H]' : 'Ukryj Menu [H]';
    }
  }

  if (desktopPiPWindow && !desktopPiPWindow.closed) {
    const doc = desktopPiPWindow.document;
    const pPts = doc.getElementById('pip-points');
    const pRank = doc.getElementById('pip-rank');
    const pConcept = doc.getElementById('pip-concept');
    const pMeta = doc.getElementById('pip-meta');
    if (pPts) pPts.textContent = `${snap.phoneticPoints} PF`;
    if (pRank) pRank.textContent = `${snap.rank.code} · ${snap.rank.title}`;
    if (pConcept) pConcept.textContent = latest ? `${latest.concept} (+${latest.pointsEarned} PF)` : 'Gotowy do nauki';
    if (pMeta) pMeta.textContent = `Epoka #${snap.generationEpoch} · Ton ${snap.effectivePitch.toFixed(2)}x · Rezonans ${snap.resonancePct}%`;
  }
}

export async function openDocumentPiPEvolutionWindow() {
  if (typeof window === 'undefined' || !('documentPictureInPicture' in window)) {
    return { supported: false, reason: 'Przeglądarka lub ramka nie udostępnia Document Picture-in-Picture API — aktywna pozostaje projekcja holograficzna na ekranie.' };
  }

  if (desktopPiPWindow && !desktopPiPWindow.closed) {
    desktopPiPWindow.focus();
    return { supported: true, reused: true };
  }

  try {
    const pipWin = await window.documentPictureInPicture.requestWindow({
      width: 340,
      height: 230
    });
    desktopPiPWindow = pipWin;

    pipWin.document.body.style.cssText = 'margin:0;background:#060a14;color:#f8fafc;font-family:"JetBrains Mono",monospace;padding:12px;display:flex;flex-direction:column;gap:8px;box-sizing:border-box;';
    pipWin.document.body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(34,211,238,0.3);padding-bottom:6px;">
        <span style="font-size:10px;letter-spacing:0.1em;color:#22d3ee;font-weight:700;">EKOTONE · DZIENNIK EWOLUCJI</span>
        <span id="pip-rank" style="font-size:10px;color:#cbd5e1;">LVL 01</span>
      </div>
      <div style="display:flex;align-items:baseline;justify-content:space-between;">
        <strong id="pip-points" style="font-size:24px;color:#ffffff;font-variant-numeric:tabular-nums;">0 PF</strong>
        <span id="pip-meta" style="font-size:10px;color:#94a3b8;">Epoka #0</span>
      </div>
      <canvas id="pip-spectrum-canvas" style="width:100%;height:56px;border:1px solid rgba(34,211,238,0.24);border-radius:2px;"></canvas>
      <div id="pip-concept" style="font-size:11px;color:#e2e8f0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Gotowy do nauki</div>
      <button id="pip-btn-speak" style="background:#22d3ee;color:#050912;border:none;padding:6px 10px;font-weight:700;font-size:11px;cursor:pointer;border-radius:2px;">Odsłuchaj ostatnią adaptację</button>
    `;

    const speakBtn = pipWin.document.getElementById('pip-btn-speak');
    if (speakBtn) {
      speakBtn.addEventListener('click', () => {
        const snap = voiceEngine.getEvolutionJournalSnapshot();
        if (snap.conceptAdaptations[0]) {
          voiceEngine.previewConceptAdaptationDiff(snap.conceptAdaptations[0].id);
        } else {
          voiceEngine.speak('Dziennik ewolucji Ekotone jest aktywny na Twoim pulpicie.');
        }
      });
    }

    const animatePiP = (ts) => {
      if (!desktopPiPWindow || desktopPiPWindow.closed) return;
      const c = desktopPiPWindow.document.getElementById('pip-spectrum-canvas');
      if (c) drawSpectroCanvas(c, voiceEngine.getEvolutionJournalSnapshot(), ts);
      desktopPiPWindow.requestAnimationFrame(animatePiP);
    };
    pipWin.requestAnimationFrame(animatePiP);

    pipWin.addEventListener('pagehide', () => {
      desktopPiPWindow = null;
    });

    updateDesktopWidgetDOM();
    return { supported: true };
  } catch (err) {
    return {
      supported: false,
      reason: err?.message || 'Okno Document PiP zostało zablokowane przez politykę ramki — korzystaj z warstwy holograficznej Na Pulpicie.'
    };
  }
}

export function isEvolutionDesktopProjectionOpen() {
  return Boolean(desktopWidgetEl);
}

export function closeEvolutionDesktopProjection() {
  if (desktopCanvasRaf) {
    cancelAnimationFrame(desktopCanvasRaf);
    desktopCanvasRaf = null;
  }
  if (typeof desktopUnsubscribe === 'function') {
    desktopUnsubscribe();
    desktopUnsubscribe = null;
  }
  if (desktopWidgetEl) {
    desktopWidgetEl.remove();
    desktopWidgetEl = null;
  }
}

export function openEvolutionDesktopProjection({ onOpenFullJournal = null, onNotification = null } = {}) {
  if (desktopWidgetEl || typeof document === 'undefined') return desktopWidgetEl;

  let savedPos = { left: 22, bottom: 26 };
  try {
    const raw = localStorage.getItem(DESKTOP_POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.left === 'number' && typeof parsed.top === 'number') {
        savedPos = { left: parsed.left, top: parsed.top };
      }
    }
  } catch {}

  desktopWidgetEl = document.createElement('aside');
  desktopWidgetEl.id = 'ekotone-evolution-desktop-widget';
  desktopWidgetEl.className = 'evdesk-widget';
  desktopWidgetEl.setAttribute('aria-label', 'Holograficzny Dziennik Ewolucji Ekotone na pulpicie');
  if (typeof savedPos.top === 'number') {
    desktopWidgetEl.style.left = `${Math.max(10, Math.min(window.innerWidth - 320, savedPos.left))}px`;
    desktopWidgetEl.style.top = `${Math.max(10, Math.min(window.innerHeight - 190, savedPos.top))}px`;
  } else {
    desktopWidgetEl.style.left = `${savedPos.left}px`;
    desktopWidgetEl.style.bottom = `${savedPos.bottom}px`;
  }

  desktopWidgetEl.innerHTML = `
    <div class="evdesk-drag-bar" id="evdesk-drag-bar">
      <span class="evdesk-kicker font-mono">DZIENNIK EWOLUCJI · PULPIT</span>
      <div class="evdesk-bar-actions">
        <button type="button" class="evdesk-icon-btn font-mono" id="evdesk-btn-pip" title="Otwórz jako osobne okno ponad pulpitem (Document PiP)">PiP</button>
        <button type="button" class="evdesk-icon-btn font-mono" id="evdesk-btn-full" title="Otwórz pełny Dziennik Ewolucji">Pełny</button>
        <button type="button" class="evdesk-icon-btn font-mono" id="evdesk-btn-close" title="Zamknij projekcję">✕</button>
      </div>
    </div>
    <div class="evdesk-body">
      <div class="evdesk-kpi-row">
        <strong class="evdesk-points font-mono tabular-nums" id="evdesk-points">0 PF</strong>
        <span class="evdesk-rank font-mono" id="evdesk-rank">LVL 01 · Iskra Sylabiczna</span>
      </div>
      <div class="evdesk-progress-track">
        <div class="evdesk-progress-fill" id="evdesk-progress" style="width: 0%"></div>
      </div>
      <canvas class="evdesk-spectrum-canvas" id="evdesk-spectrum-canvas" aria-hidden="true"></canvas>
      <div class="evdesk-latest" id="evdesk-latest-concept">Oczekuje na nowe pojęcie z dialogu</div>
      <div class="evdesk-metrics font-mono tabular-nums" id="evdesk-metrics">Epoka #0 · Pojęcia: 0</div>
      <div class="evdesk-footer-actions">
        <button type="button" class="evdesk-action-btn font-mono" id="evdesk-btn-hidemenu">Ukryj Menu [H]</button>
        <button type="button" class="evdesk-action-btn accent font-mono" id="evdesk-btn-replay">Odsłuchaj Δ</button>
      </div>
    </div>
  `;

  document.body.appendChild(desktopWidgetEl);

  // Obsługa przeciągania po całym pulpicie aplikacji
  const dragBar = desktopWidgetEl.querySelector('#evdesk-drag-bar');
  let dragCtx = null;
  if (dragBar) {
    dragBar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      const rect = desktopWidgetEl.getBoundingClientRect();
      dragCtx = {
        startX: e.clientX,
        startY: e.clientY,
        origLeft: rect.left,
        origTop: rect.top
      };
      desktopWidgetEl.style.bottom = 'auto';
      desktopWidgetEl.style.left = `${rect.left}px`;
      desktopWidgetEl.style.top = `${rect.top}px`;
      try { dragBar.setPointerCapture(e.pointerId); } catch {}
    });

    dragBar.addEventListener('pointermove', (e) => {
      if (!dragCtx) return;
      const nextLeft = Math.max(8, Math.min(window.innerWidth - desktopWidgetEl.offsetWidth - 8, dragCtx.origLeft + (e.clientX - dragCtx.startX)));
      const nextTop = Math.max(8, Math.min(window.innerHeight - desktopWidgetEl.offsetHeight - 8, dragCtx.origTop + (e.clientY - dragCtx.startY)));
      desktopWidgetEl.style.left = `${nextLeft}px`;
      desktopWidgetEl.style.top = `${nextTop}px`;
    });

    const endDrag = () => {
      if (!dragCtx) return;
      dragCtx = null;
      const rect = desktopWidgetEl.getBoundingClientRect();
      try {
        localStorage.setItem(DESKTOP_POS_STORAGE_KEY, JSON.stringify({ left: rect.left, top: rect.top }));
      } catch {}
    };
    dragBar.addEventListener('pointerup', endDrag);
    dragBar.addEventListener('pointercancel', endDrag);
  }

  desktopWidgetEl.querySelector('#evdesk-btn-close')?.addEventListener('click', () => {
    closeEvolutionDesktopProjection();
  });

  desktopWidgetEl.querySelector('#evdesk-btn-full')?.addEventListener('click', () => {
    if (onOpenFullJournal) onOpenFullJournal();
  });

  desktopWidgetEl.querySelector('#evdesk-btn-hidemenu')?.addEventListener('click', () => {
    uiAutoFadeManager.toggleManualHide();
    updateDesktopWidgetDOM();
  });

  desktopWidgetEl.querySelector('#evdesk-btn-replay')?.addEventListener('click', () => {
    const snap = voiceEngine.getEvolutionJournalSnapshot();
    if (snap.conceptAdaptations[0]) {
      voiceEngine.previewConceptAdaptationDiff(snap.conceptAdaptations[0].id);
    } else {
      voiceEngine.speak('Uczę się nowych pojęć i zbieram punkty fonetyczne.');
    }
  });

  desktopWidgetEl.querySelector('#evdesk-btn-pip')?.addEventListener('click', async () => {
    const res = await openDocumentPiPEvolutionWindow();
    if (!res.supported && onNotification) {
      onNotification(res.reason);
    }
  });

  desktopUnsubscribe = voiceEngine.subscribeEvolutionJournal(() => updateDesktopWidgetDOM());
  updateDesktopWidgetDOM();

  const canvas = desktopWidgetEl.querySelector('#evdesk-spectrum-canvas');
  const tick = (ts) => {
    if (!desktopWidgetEl) return;
    if (canvas) drawSpectroCanvas(canvas, voiceEngine.getEvolutionJournalSnapshot(), ts);
    desktopCanvasRaf = requestAnimationFrame(tick);
  };
  desktopCanvasRaf = requestAnimationFrame(tick);

  return desktopWidgetEl;
}

export function toggleEvolutionDesktopProjection(opts = {}) {
  if (desktopWidgetEl) {
    closeEvolutionDesktopProjection();
    return false;
  }
  openEvolutionDesktopProjection(opts);
  return true;
}

/* ==========================================================================
   MAIN HUD EVOLUTION JOURNAL VIEW (DOCKED & MODAL)
   ========================================================================== */
export class VoiceEvolutionJournalView {
  constructor(container, {
    mode = 'docked',
    onAskConcept = null,
    onToggleExpand = null,
    onNotification = null
  } = {}) {
    this.container = container;
    this.mode = mode;
    this.onAskConcept = onAskConcept;
    this.onToggleExpand = onToggleExpand;
    this.onNotification = onNotification;
    this.filter = 'all';
    this.activePreviewId = null;
    this.previewStage = null;
    this.destroyed = false;

    this.unsubJournal = voiceEngine.subscribeEvolutionJournal
      ? voiceEngine.subscribeEvolutionJournal(() => {
          if (!this.destroyed) this.render();
        })
      : null;

    if (this.container) {
      this.render();
    }
  }

  render() {
    if (!this.container || this.destroyed) return;
    const snap = voiceEngine.getEvolutionJournalSnapshot();
    const bd = snap.phoneticBreakdown;
    const nextTargetText = snap.nextRank
      ? `Do rangi ${snap.nextRank.title}: ${Math.max(0, snap.nextRank.minPoints - snap.phoneticPoints)} PF`
      : 'Osiągnięto najwyższą rangę spektralną';

    const desktopPinned = isEvolutionDesktopProjectionOpen();
    const expandLabel = this.mode === 'modal' ? 'Zamknij pełny ekran' : 'Powiększ widok';

    this.container.innerHTML = `
      <section class="evoj-shell mode-${this.mode}" aria-label="Dziennik Ewolucji Głosu Ekotone">
        <header class="evoj-header">
          <div class="evoj-title-col">
            <span class="evoj-kicker font-mono">${escapeEvoHtml(snap.rank.code)} · EWOLUCJA FONETYCZNA EKOTONE</span>
            <h3 class="evoj-title">Dziennik Ewolucji Głosu</h3>
          </div>
          <div class="evoj-header-actions">
            <button type="button" class="evoj-btn-action ${desktopPinned ? 'active' : ''}" id="evoj-btn-desktop-${this.mode}">
              ${desktopPinned ? 'Przypięto na pulpicie' : 'Przypnij na pulpicie'}
            </button>
            <button type="button" class="evoj-btn-action" id="evoj-btn-pip-${this.mode}">Okno PiP</button>
            ${this.onToggleExpand ? `<button type="button" class="evoj-btn-action accent" id="evoj-btn-expand-${this.mode}">${expandLabel}</button>` : ''}
          </div>
        </header>

        <div class="evoj-hero-strip">
          <div class="evoj-points-block">
            <span class="evoj-lbl font-mono">ZDOBYTE PUNKTY FONETYCZNE</span>
            <div class="evoj-points-row">
              <strong class="evoj-points-val font-mono tabular-nums">${snap.phoneticPoints}</strong>
              <span class="evoj-points-unit font-mono">PF</span>
              <span class="evoj-rank-name">${escapeEvoHtml(snap.rank.title)}</span>
            </div>
            <div class="evoj-rank-track">
              <div class="evoj-rank-fill" style="width: ${snap.rankProgressPct}%"></div>
            </div>
            <div class="evoj-rank-meta font-mono tabular-nums">
              <span>${escapeEvoHtml(nextTargetText)}</span>
              <span aria-hidden="true">·</span>
              <span>Epoka #${snap.generationEpoch}</span>
              <span aria-hidden="true">·</span>
              <span>Pojęcia: ${snap.knownConceptsCount}</span>
            </div>
          </div>

          <div class="evoj-breakdown-grid font-mono tabular-nums">
            <div class="evoj-bd-cell">
              <span class="evoj-bd-lbl">Artykulacja</span>
              <strong class="evoj-bd-val">${bd.articulation}</strong>
            </div>
            <div class="evoj-bd-cell">
              <span class="evoj-bd-lbl">Harmonia</span>
              <strong class="evoj-bd-val">${bd.harmony}</strong>
            </div>
            <div class="evoj-bd-cell">
              <span class="evoj-bd-lbl">Ciekawość</span>
              <strong class="evoj-bd-val">${bd.curiosity}</strong>
            </div>
            <div class="evoj-bd-cell">
              <span class="evoj-bd-lbl">Rezonans pojęć</span>
              <strong class="evoj-bd-val">${bd.lexicalResonance}</strong>
            </div>
          </div>
        </div>

        <div class="evoj-chart-box">
          <div class="evoj-chart-head">
            <span class="evoj-sub-title">Krzywa Adaptacji Wektora Prosodycznego</span>
            <div class="evoj-chart-legend font-mono">
              <span><i style="background:#22d3ee"></i>Ciekawość</span>
              <span><i style="background:#fb7185"></i>Ciepło</span>
              <span><i style="background:#f59e0b"></i>Energia</span>
              <span><i style="background:#34d399"></i>Rezonans</span>
            </div>
          </div>
          ${renderProsodyEvolutionSvg(snap)}
        </div>

        <div class="evoj-timeline-section">
          <div class="evoj-timeline-bar">
            <span class="evoj-sub-title">Historia Adaptacji Intonacji do Pojęć (${snap.conceptAdaptations.length})</span>
            <div class="evoj-filter-group">
              <button type="button" class="evoj-filter-btn ${this.filter === 'all' ? 'active' : ''}" data-evoj-filter="all">Wszystko</button>
              <button type="button" class="evoj-filter-btn ${this.filter === 'concept' ? 'active' : ''}" data-evoj-filter="concept">Nowe pojęcia</button>
              <button type="button" class="evoj-filter-btn ${this.filter === 'dialog' ? 'active' : ''}" data-evoj-filter="dialog">Dialogi</button>
              <button type="button" class="evoj-filter-btn ${this.filter === 'training' ? 'active' : ''}" data-evoj-filter="training">Trening</button>
            </div>
          </div>
          <div class="evoj-timeline-list">
            ${renderEvolutionTimelineHtml(snap, {
              filter: this.filter,
              activePreviewId: this.activePreviewId,
              previewStage: this.previewStage
            })}
          </div>
        </div>
      </section>
    `;

    this.bindEvents();
  }

  bindEvents() {
    if (!this.container || this.destroyed) return;

    this.container.querySelector(`#evoj-btn-desktop-${this.mode}`)?.addEventListener('click', () => {
      const opened = toggleEvolutionDesktopProjection({
        onOpenFullJournal: this.onToggleExpand || null,
        onNotification: this.onNotification || null
      });
      this.render();
      if (this.onNotification) {
        this.onNotification(opened ? 'Przypięto holograficzny Dziennik Ewolucji na ekranie.' : 'Ukryto projekcję na pulpicie.');
      }
    });

    this.container.querySelector(`#evoj-btn-pip-${this.mode}`)?.addEventListener('click', async () => {
      const res = await openDocumentPiPEvolutionWindow();
      if (!res.supported) {
        openEvolutionDesktopProjection({
          onOpenFullJournal: this.onToggleExpand || null,
          onNotification: this.onNotification || null
        });
        this.render();
        if (this.onNotification) this.onNotification(res.reason);
      }
    });

    this.container.querySelector(`#evoj-btn-expand-${this.mode}`)?.addEventListener('click', () => {
      if (this.onToggleExpand) this.onToggleExpand();
    });

    this.container.querySelectorAll('[data-evoj-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.filter = btn.getAttribute('data-evoj-filter') || 'all';
        this.render();
      });
    });

    this.container.querySelectorAll('[data-evoj-compare]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-evoj-compare');
        if (!id) return;
        this.activePreviewId = id;
        this.previewStage = 'before';
        this.render();
        voiceEngine.previewConceptAdaptationDiff(id, (stage) => {
          if (this.destroyed) return;
          if (stage === 'done') {
            this.activePreviewId = null;
            this.previewStage = null;
          } else {
            this.previewStage = stage;
          }
          this.render();
        });
      });
    });

    this.container.querySelectorAll('[data-evoj-ask]').forEach(btn => {
      btn.addEventListener('click', () => {
        const concept = btn.getAttribute('data-evoj-ask');
        if (concept && this.onAskConcept) {
          this.onAskConcept(`Wyjaśnij proszę pojęcie „${concept}” i pokaż, jak zmieniło ono Twój głos.`);
        }
      });
    });
  }

  destroy() {
    this.destroyed = true;
    if (typeof this.unsubJournal === 'function') this.unsubJournal();
  }
}
