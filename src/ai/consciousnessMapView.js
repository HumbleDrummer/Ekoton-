// @ts-nocheck -- TODO: migrate to strict checkJs
// Interaktywna graficzna Mapa Świadomości Ekotone (Consciousness Map Graph)
// Łączy trzy warstwy pamięci: Doświadczenia (IndexedDB) ↔ Fakty / Encyklopedia PL ↔ Priorytety Instrukcji Systemowej.
// Integruje się na żywo z modułem Emocjonalnego Rezonansu w VoiceEngine.

import { voiceEngine, SYSTEM_PRIORITY_AXES } from './voiceEngine.js';
import { ekotoneMemoryDB } from './ekotoneMemoryDB.js';
import { CORE_POLISH_ENCYCLOPEDIA, CORE_POLISH_DICTIONARY, polishKnowledgeEngine } from './polishKnowledgeEngine.js';

function escapeMapHtml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function hashString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Hybrydowy deterministyczny silnik siłowy (3 strefy warstwowe + relaksacja sprężynowa)
 * dający natychmiast czytelny, stabilny graf z zachowaniem fizycznych pozycji po przeciągnięciu.
 */
export function computeForceLayout(graphModel, width = 920, height = 490, savedPositions = null) {
  const nodes = (graphModel?.nodes || []).map(n => ({ ...n }));
  const edges = (graphModel?.edges || []).map(e => ({ ...e }));

  const expNodes = nodes.filter(n => n.kind === 'experience');
  const factNodes = nodes.filter(n => n.kind === 'fact');
  const prioNodes = nodes.filter(n => n.kind === 'priority');

  const placeRow = (list, yRatio, spreadScale = 0.84) => {
    const count = Math.max(1, list.length);
    const usableW = width * spreadScale;
    const startX = (width - usableW) / 2;
    list.forEach((n, idx) => {
      const saved = savedPositions?.get?.(n.id);
      if (saved && saved.pinnedByUser) {
        n.x = saved.x;
        n.y = saved.y;
        n.pinnedByUser = true;
        return;
      }
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        n.x = saved.x;
        n.y = saved.y;
        return;
      }
      const jitterX = (hashString(n.id + '_x') - 0.5) * 34;
      const jitterY = (hashString(n.id + '_y') - 0.5) * 42;
      const xStep = count === 1 ? usableW / 2 : (idx / (count - 1)) * usableW;
      n.x = clamp(startX + xStep + jitterX, 58, width - 58);
      n.y = clamp(height * yRatio + (idx % 2 === 0 ? -16 : 16) + jitterY, 48, height - 48);
    });
  };

  placeRow(expNodes, 0.21, 0.86);
  placeRow(factNodes, 0.52, 0.88);
  placeRow(prioNodes, 0.83, 0.80);

  const nodeById = new Map(nodes.map(n => [n.id, n]));
  const vx = new Map(nodes.map(n => [n.id, 0]));
  const vy = new Map(nodes.map(n => [n.id, 0]));

  const layerAnchorY = {
    experience: height * 0.21,
    fact: height * 0.52,
    priority: height * 0.83
  };

  // Relaksacja siłowa (48 kroków): odpychanie + przyciąganie po krawędziach + prowadnica warstw
  const iterations = 48;
  for (let iter = 0; iter < iterations; iter++) {
    const damping = 0.72 * (1 - iter / (iterations * 1.25));

    // Odpychanie między węzłami
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let distSq = dx * dx + dy * dy;
        if (distSq < 1) {
          dx = 0.7;
          dy = -0.5;
          distSq = 1;
        }
        const minDist = (a.kind === b.kind) ? 92 : 76;
        if (distSq < minDist * minDist * 3.2) {
          const dist = Math.sqrt(distSq);
          const force = Math.min(26, (minDist * minDist) / Math.max(120, distSq));
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (!a.pinnedByUser) {
            vx.set(a.id, vx.get(a.id) + fx);
            vy.set(a.id, vy.get(a.id) + fy * 0.55);
          }
          if (!b.pinnedByUser) {
            vx.set(b.id, vx.get(b.id) - fx);
            vy.set(b.id, vy.get(b.id) - fy * 0.55);
          }
        }
      }
    }

    // Przyciąganie sprężynowe wzdłuż silnych powiązań
    for (const e of edges) {
      const s = nodeById.get(e.source);
      const t = nodeById.get(e.target);
      if (!s || !t) continue;
      const dx = t.x - s.x;
      const dy = t.y - s.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const idealDist = 148 - e.weight * 48;
      const pull = (dist - idealDist) * 0.045 * (0.5 + e.weight);
      const fx = (dx / dist) * pull;
      const fy = (dy / dist) * pull;
      if (!s.pinnedByUser) {
        vx.set(s.id, vx.get(s.id) + fx);
        vy.set(s.id, vy.get(s.id) + fy * 0.35);
      }
      if (!t.pinnedByUser) {
        vx.set(t.id, vx.get(t.id) - fx);
        vy.set(t.id, vy.get(t.id) - fy * 0.35);
      }
    }

    // Kotwiczenie warstwowe & integracja pozycji
    for (const n of nodes) {
      if (n.pinnedByUser) continue;
      const targetY = layerAnchorY[n.kind] || height * 0.5;
      const anchorPullY = (targetY - n.y) * 0.16;
      const centerPullX = (width * 0.5 - n.x) * 0.012;
      const nvx = (vx.get(n.id) + centerPullX) * damping;
      const nvy = (vy.get(n.id) + anchorPullY) * damping;
      n.x = clamp(n.x + nvx, 54, width - 54);
      n.y = clamp(n.y + nvy, 46, height - 46);
      vx.set(n.id, nvx * 0.5);
      vy.set(n.id, nvy * 0.5);
    }
  }

  return { nodes, edges, width, height, stats: graphModel.stats };
}

/**
 * Generuje czysty kod SVG dla bieżącego grafu Mapy Świadomości (używane w widoku live i w testach).
 */
export function renderConsciousnessGraphSvgMarkup(layout, {
  selectedNodeId = null,
  hoveredNodeId = null,
  filterLayer = 'all',
  searchQuery = '',
  transform = { x: 0, y: 0, k: 1 }
} = {}) {
  const { nodes = [], edges = [], width = 920, height = 490 } = layout || {};
  const q = String(searchQuery || '').trim().toLowerCase();

  const isNodeVisible = (n) => {
    if (filterLayer !== 'all' && n.kind !== filterLayer) return false;
    if (q) {
      const hay = `${n.label} ${n.fullTitle} ${n.subtitle} ${n.description}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  };

  const visibleNodeIds = new Set(nodes.filter(isNodeVisible).map(n => n.id));
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  const focusId = hoveredNodeId || selectedNodeId;

  const connectedToFocus = new Set();
  if (focusId && visibleNodeIds.has(focusId)) {
    connectedToFocus.add(focusId);
    for (const e of edges) {
      if (e.source === focusId && visibleNodeIds.has(e.target)) connectedToFocus.add(e.target);
      if (e.target === focusId && visibleNodeIds.has(e.source)) connectedToFocus.add(e.source);
    }
  }

  const edgesSvg = edges.map((e, idx) => {
    if (!visibleNodeIds.has(e.source) || !visibleNodeIds.has(e.target)) return '';
    const s = nodeMap.get(e.source);
    const t = nodeMap.get(e.target);
    if (!s || !t) return '';

    const isFocusedEdge = focusId ? (e.source === focusId || e.target === focusId) : false;
    const isDimmed = Boolean(focusId) && !isFocusedEdge;
    const midX = (s.x + t.x) / 2;
    const midY = (s.y + t.y) / 2;
    const bend = ((idx % 2 === 0 ? 1 : -1) * 18) + (s.x - t.x) * 0.04;
    const pathD = `M ${s.x.toFixed(1)} ${s.y.toFixed(1)} Q ${(midX + bend).toFixed(1)} ${midY.toFixed(1)} ${t.x.toFixed(1)} ${t.y.toFixed(1)}`;

    let strokeHex = '#22d3ee';
    if (e.kind === 'exp-fact') strokeHex = '#a855f7';
    else if (e.kind === 'fact-prio') strokeHex = '#10b981';
    else if (e.kind === 'exp-prio') strokeHex = '#38bdf8';

    const baseWidth = 1.0 + e.weight * 2.4 + (isFocusedEdge ? 1.1 : 0);
    const baseOpacity = isDimmed ? 0.14 : (0.34 + e.weight * 0.56 + (isFocusedEdge ? 0.2 : 0));

    const pulseNode = (e.weight >= 0.44 || isFocusedEdge) && !isDimmed
      ? `<circle r="${isFocusedEdge ? 3.2 : 2.3}" fill="${strokeHex}" class="cmap-edge-pulse">
           <animateMotion dur="${(Math.max(1.6, 4.4 - e.weight * 2.2)).toFixed(2)}s" repeatCount="indefinite" path="${pathD}" />
         </circle>`
      : '';

    return `
      <g class="cmap-edge-group ${isFocusedEdge ? 'is-focused' : ''} ${isDimmed ? 'is-dimmed' : ''}" data-edge-id="${escapeMapHtml(e.id)}">
        <path d="${pathD}" fill="none" stroke="${strokeHex}" stroke-width="${baseWidth.toFixed(2)}" stroke-opacity="${Math.min(0.98, baseOpacity).toFixed(2)}" stroke-linecap="round" />
        ${pulseNode}
      </g>
    `;
  }).join('');

  const nodesSvg = nodes.filter(n => visibleNodeIds.has(n.id)).map((n) => {
    const isSelected = n.id === selectedNodeId;
    const isFocused = focusId ? connectedToFocus.has(n.id) : true;
    const isDimmed = Boolean(focusId) && !isFocused;

    let shapeMarkup = '';
    let accent = '#38bdf8';
    let badgeText = '';

    if (n.kind === 'priority') {
      accent = n.locked ? '#f59e0b' : n.tier === 'DOMINUJĄCY' ? '#22d3ee' : '#10b981';
      const r = 21 + (n.normStrength || 0.5) * 7;
      // Sześciokąt taktyczny dla priorytetów instrukcji systemowej
      const hexPts = [0, 1, 2, 3, 4, 5].map(i => {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
      }).join(' ');
      shapeMarkup = `
        <polygon points="${hexPts}" class="cmap-node-shape kind-priority" stroke="${accent}" stroke-width="${isSelected ? 2.5 : 1.6}" />
      `;
      badgeText = `${Math.round(n.weight)}%`;
    } else if (n.kind === 'fact') {
      accent = n.subKind === 'semantic_fact' ? '#f472b6' : n.subKind === 'encyclopedia' ? '#a855f7' : '#818cf8';
      const r = 16 + Math.min(5, (n.degree || 0) * 1.1);
      // Ośmiokąt cyberpunkowy dla faktów i encyklopedii
      const octPts = [0, 1, 2, 3, 4, 5, 6, 7].map(i => {
        const a = (Math.PI / 4) * i + Math.PI / 8;
        return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
      }).join(' ');
      shapeMarkup = `
        <polygon points="${octPts}" class="cmap-node-shape kind-fact" stroke="${accent}" stroke-width="${isSelected ? 2.4 : 1.4}" />
      `;
      badgeText = n.subKind === 'semantic_fact' ? 'FAKT' : n.subKind === 'encyclopedia' ? 'ENC' : 'LEX';
    } else {
      accent = n.pinned ? '#fbbf24' : '#38bdf8';
      const r = 14 + (n.salienceScore || 0.5) * 6;
      shapeMarkup = `
        <circle r="${r.toFixed(1)}" class="cmap-node-shape kind-experience" stroke="${accent}" stroke-width="${isSelected ? 2.4 : 1.5}" />
        ${n.pinned ? `<circle r="${(r + 4.5).toFixed(1)}" fill="none" stroke="#fbbf24" stroke-width="1" stroke-dasharray="3 2" />` : ''}
      `;
      badgeText = String(n.triggerType || 'EXP').slice(0, 4).toUpperCase();
    }

    const shortLabel = n.label.length > 21 ? `${n.label.slice(0, 20)}…` : n.label;
    const selectRing = isSelected
      ? `<circle r="31" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-dasharray="4 3" opacity="0.85" />`
      : '';

    return `
      <g class="cmap-node-group kind-${n.kind} ${isSelected ? 'is-selected' : ''} ${isDimmed ? 'is-dimmed' : ''}"
         data-node-id="${escapeMapHtml(n.id)}"
         transform="translate(${n.x.toFixed(1)}, ${n.y.toFixed(1)})">
        ${selectRing}
        ${shapeMarkup}
        <text y="1" text-anchor="middle" dominant-baseline="middle" class="cmap-node-badge font-mono">${escapeMapHtml(badgeText)}</text>
        <text y="32" text-anchor="middle" class="cmap-node-label">${escapeMapHtml(shortLabel)}</text>
      </g>
    `;
  }).join('');

  const layerBandsSvg = `
    <g class="cmap-layer-guides" opacity="0.58">
      <line x1="20" y1="${(height * 0.21).toFixed(0)}" x2="${width - 20}" y2="${(height * 0.21).toFixed(0)}" stroke="rgba(56, 189, 248, 0.14)" stroke-dasharray="4 6" />
      <text x="16" y="${(height * 0.21 - 28).toFixed(0)}" class="cmap-band-tag font-mono">WARSTWA I · DOŚWIADCZENIA &amp; DECYZJE</text>
      <line x1="20" y1="${(height * 0.52).toFixed(0)}" x2="${width - 20}" y2="${(height * 0.52).toFixed(0)}" stroke="rgba(168, 85, 247, 0.16)" stroke-dasharray="4 6" />
      <text x="16" y="${(height * 0.52 - 28).toFixed(0)}" class="cmap-band-tag font-mono">WARSTWA II · FAKTY SEMANTYCZNE &amp; ENCYKLOPEDIA PL</text>
      <line x1="20" y1="${(height * 0.83).toFixed(0)}" x2="${width - 20}" y2="${(height * 0.83).toFixed(0)}" stroke="rgba(16, 185, 129, 0.16)" stroke-dasharray="4 6" />
      <text x="16" y="${(height * 0.83 - 30).toFixed(0)}" class="cmap-band-tag font-mono">WARSTWA III · PRIORYTETY SYSTEM PROMPT</text>
    </g>
  `;

  return `
    <svg class="cmap-svg-canvas" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Graf Mapy Świadomości Ekotone">
      <defs>
        <pattern id="cmap-grid-pattern" width="32" height="32" patternUnits="userSpaceOnUse">
          <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148, 163, 184, 0.08)" stroke-width="1" />
        </pattern>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#cmap-grid-pattern)" class="cmap-bg-hit" />
      <g class="cmap-viewport-group" transform="translate(${transform.x.toFixed(1)}, ${transform.y.toFixed(1)}) scale(${transform.k.toFixed(3)})">
        ${layerBandsSvg}
        <g class="cmap-edges-layer">${edgesSvg}</g>
        <g class="cmap-nodes-layer">${nodesSvg}</g>
      </g>
    </svg>
  `;
}

export class ConsciousnessMapView {
  constructor(container, {
    mode = 'docked',
    onAskEkotone = null,
    onToggleExpand = null,
    onTriggerAR = null,
    onNotification = null
  } = {}) {
    this.container = container;
    this.mode = mode;
    this.onAskEkotone = onAskEkotone;
    this.onToggleExpand = onToggleExpand;
    this.onTriggerAR = onTriggerAR;
    this.onNotification = onNotification;

    this.destroyed = false;
    this.selectedNodeId = null;
    this.hoveredNodeId = null;
    this.filterLayer = 'all';
    this.searchQuery = '';
    this.transform = { x: 0, y: 0, k: 1.0 };
    this.userPositions = new Map();
    this.cachedLayout = null;

    this.dragState = null; // { kind: 'node'|'pan', nodeId, startX, startY, origX, origY, moved }

    this.knowledgeSnapshot = {
      semanticFacts: [],
      encyclopedia: [...CORE_POLISH_ENCYCLOPEDIA.slice(0, 8)],
      dictionary: [...CORE_POLISH_DICTIONARY.slice(0, 6)]
    };

    this.unsubscribeExp = voiceEngine.subscribeExperiences
      ? voiceEngine.subscribeExperiences(() => { if (!this.destroyed) this.refreshDataAndRender(false); })
      : null;

    this.unsubscribeVoice = voiceEngine.subscribeVoiceModulation
      ? voiceEngine.subscribeVoiceModulation(() => { if (!this.destroyed) this.updateResonanceHeaderOnly(); })
      : null;

    this.unsubscribeDB = ekotoneMemoryDB.subscribe
      ? ekotoneMemoryDB.subscribe((ev) => {
          if (!this.destroyed && ev && (ev.type === 'KNOWLEDGE_UPDATED' || ev.type === 'EXPERIENCE_RECORDED' || ev.type === 'EXPERIENCE_UPDATED')) {
            this.loadKnowledgeAndRender();
          }
        })
      : null;

    if (this.container) {
      this.loadKnowledgeAndRender();
    }
  }

  async loadKnowledgeAndRender() {
    if (this.destroyed) return;
    try {
      await polishKnowledgeEngine.seedPromise;
      const [facts, enc, dict] = await Promise.all([
        ekotoneMemoryDB.getAllSemanticFacts(60),
        ekotoneMemoryDB.getAllEncyclopediaEntries(60),
        ekotoneMemoryDB.getAllCustomLexiconTerms(40)
      ]);
      this.knowledgeSnapshot = {
        semanticFacts: facts || [],
        encyclopedia: (enc && enc.length > 0) ? enc : [...CORE_POLISH_ENCYCLOPEDIA],
        dictionary: (dict && dict.length > 0) ? dict : [...CORE_POLISH_DICTIONARY]
      };
      if (voiceEngine.syncConsciousnessKnowledgeNodes) {
        voiceEngine.syncConsciousnessKnowledgeNodes(this.knowledgeSnapshot);
      }
    } catch {}
    if (!this.destroyed) {
      this.refreshDataAndRender(true);
    }
  }

  refreshDataAndRender(recomputeLayout = true) {
    if (!this.container || this.destroyed) return;
    const rawGraph = voiceEngine.getConsciousnessGraphModel
      ? voiceEngine.getConsciousnessGraphModel(this.knowledgeSnapshot)
      : null;
    if (!rawGraph) return;

    if (!this.cachedLayout || recomputeLayout) {
      this.cachedLayout = computeForceLayout(rawGraph, 920, 490, this.userPositions);
    } else {
      const merged = computeForceLayout(rawGraph, 920, 490, this.userPositions);
      this.cachedLayout = merged;
    }

    if (this.selectedNodeId && !this.cachedLayout.nodes.some(n => n.id === this.selectedNodeId)) {
      this.selectedNodeId = null;
    }
    if (!this.selectedNodeId && this.cachedLayout.nodes.length > 0) {
      // Domyślnie wskaż węzeł o najsilniejszym rezonansie
      const sorted = [...this.cachedLayout.nodes].sort((a, b) => (b.resonanceScore || 0) - (a.resonanceScore || 0));
      this.selectedNodeId = sorted[0]?.id || null;
    }

    this.render();
  }

  updateResonanceHeaderOnly() {
    if (!this.container || this.destroyed) return;
    const tel = voiceEngine.getEmotionalVoiceTelemetry ? voiceEngine.getEmotionalVoiceTelemetry() : null;
    if (!tel) return;
    const resEl = this.container.querySelector('#cmap-resonance-readout');
    if (resEl) {
      const r = tel.resonance;
      resEl.textContent = `Rezonans: ${r.relationIntensityPct}% (${r.harmonicMode}) · Intonacja ${tel.effectivePitch.toFixed(2)}x / Tempo ${tel.effectiveRate.toFixed(2)}x`;
    }
  }

  renderInspectorMarkup() {
    if (!this.cachedLayout || !this.selectedNodeId) {
      return `
        <div class="cmap-inspector-empty">
          <strong class="font-mono">WYBIERZ WĘZEŁ NA MAPIE</strong>
          <p>Kliknij dowolne doświadczenie, fakt z encyklopedii lub priorytet instrukcji systemowej, aby prześledzić połączenia synaptyczne i wyzwolić Emocjonalny Rezonans.</p>
        </div>
      `;
    }

    const node = this.cachedLayout.nodes.find(n => n.id === this.selectedNodeId);
    if (!node) return '';

    const nodeById = new Map(this.cachedLayout.nodes.map(n => [n.id, n]));
    const relatedEdges = this.cachedLayout.edges
      .filter(e => e.source === node.id || e.target === node.id)
      .sort((a, b) => b.weight - a.weight);

    const linksHtml = relatedEdges.length === 0
      ? '<div class="cmap-rel-empty">Brak bezpośrednich krawędzi powyżej progu rezonansu.</div>'
      : relatedEdges.map(e => {
          const otherId = e.source === node.id ? e.target : e.source;
          const other = nodeById.get(otherId);
          if (!other) return '';
          const pct = Math.round(e.weight * 100);
          return `
            <button type="button" class="cmap-rel-item" data-cmap-jump="${escapeMapHtml(other.id)}">
              <div class="cmap-rel-top">
                <span class="cmap-rel-name">${escapeMapHtml(other.label)}</span>
                <span class="cmap-rel-pct font-mono tabular-nums">${pct}%</span>
              </div>
              <div class="cmap-rel-reason">${escapeMapHtml(e.reason || '')}</div>
            </button>
          `;
        }).join('');

    let actionsHtml = '';
    if (node.kind === 'priority') {
      actionsHtml = `
        <div class="cmap-action-row">
          <button type="button" class="kb-mini-btn" data-cmap-prio-step="-5">−5%</button>
          <button type="button" class="kb-mini-btn" data-cmap-prio-step="5">+5%</button>
          <button type="button" class="kb-mini-btn ${node.locked ? 'active' : ''}" data-cmap-prio-lock="${escapeMapHtml(node.axisKey)}">
            ${node.locked ? '🔒 Odblokuj' : '🔒 Zablokuj'}
          </button>
          <button type="button" class="kb-mini-btn" data-cmap-trigger-ar>🎭 Mimika AR</button>
        </div>
      `;
    } else if (node.kind === 'experience') {
      actionsHtml = `
        <div class="cmap-action-row">
          <button type="button" class="kb-mini-btn ${node.pinned ? 'active' : ''}" data-cmap-exp-pin="${escapeMapHtml(String(node.rawId))}">
            ${node.pinned ? '📌 Odepnij' : '📌 Przypnij'}
          </button>
          <button type="button" class="kb-mini-btn" data-cmap-resonate-voice>🎙️ Rezonuj Głos</button>
          <button type="button" class="kb-mini-btn danger" data-cmap-exp-del="${escapeMapHtml(String(node.rawId))}">✕ Usuń</button>
        </div>
      `;
    } else {
      actionsHtml = `
        <div class="cmap-action-row">
          <button type="button" class="kb-mini-btn active" data-cmap-ask-fact>💬 Omów w czacie</button>
          <button type="button" class="kb-mini-btn" data-cmap-resonate-voice>🎙️ Rezonuj Głos</button>
        </div>
      `;
    }

    const kindBadge = node.kind === 'priority' ? 'PRIORYTET PROMPTU' : node.kind === 'fact' ? 'WIEDZA & FAKTY' : 'DOŚWIADCZENIE';

    return `
      <div class="cmap-inspector-card kind-${node.kind}">
        <div class="cmap-ins-head">
          <span class="cmap-ins-kind font-mono">${kindBadge}</span>
          <span class="cmap-ins-score font-mono tabular-nums">Rezonans ${(node.resonanceScore || 0).toFixed(2)}</span>
        </div>
        <h4 class="cmap-ins-title">${escapeMapHtml(node.fullTitle)}</h4>
        <div class="cmap-ins-sub font-mono">${escapeMapHtml(node.subtitle || '')}</div>
        <p class="cmap-ins-desc">${escapeMapHtml(node.description || 'Brak dodatkowego opisu.')}</p>
        ${actionsHtml}
        <div class="cmap-ins-links-title font-mono">POWIĄZANE WĘZŁY (${relatedEdges.length})</div>
        <div class="cmap-rel-list">${linksHtml}</div>
      </div>
    `;
  }

  render() {
    if (!this.container || this.destroyed) return;
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const preserveSearchFocus = Boolean(activeEl && activeEl.id === `cmap-search-${this.mode}`);
    const selStart = preserveSearchFocus ? activeEl.selectionStart : null;

    const layout = this.cachedLayout || computeForceLayout(voiceEngine.getConsciousnessGraphModel(this.knowledgeSnapshot));
    const st = layout.stats || {};
    const voiceTel = voiceEngine.getEmotionalVoiceTelemetry ? voiceEngine.getEmotionalVoiceTelemetry() : null;
    const res = voiceTel?.resonance || st;

    const expandLabel = this.mode === 'modal' ? '✕ Zamknij pełny ekran' : '⛶ Ekspansja Mapy';

    this.container.innerHTML = `
      <section class="cmap-shell mode-${this.mode}" aria-label="Mapa Świadomości Ekotone">
        <header class="cmap-header">
          <div class="cmap-title-wrap">
            <span class="cmap-kicker font-mono">NEURAL CONSCIOUSNESS TOPOLOGY</span>
            <h3 class="cmap-title">Mapa Świadomości · Węzły Doświadczeń, Wiedzy i Priorytetów</h3>
          </div>
          <div class="cmap-header-actions">
            <div class="cmap-stats-strip font-mono tabular-nums">
              <span>WĘZŁY <strong>${st.nodeCount || 0}</strong></span>
              <span>RELACJE <strong>${st.edgeCount || 0}</strong></span>
              <span>MOSTKI 3W <strong>${st.crossLayerBridgeCount || 0}</strong></span>
              <span>NATĘŻENIE <strong>${res.relationIntensityPct || 0}%</strong></span>
            </div>
            ${this.onToggleExpand ? `<button type="button" class="cmap-ctrl-btn accent" id="cmap-btn-expand-${this.mode}">${expandLabel}</button>` : ''}
          </div>
        </header>

        <div class="cmap-resonance-banner">
          <span class="cmap-res-tag font-mono">EMOCJONALNY REZONANS GŁOSU</span>
          <span class="cmap-res-text font-mono tabular-nums" id="cmap-resonance-readout">
            Rezonans: ${res.relationIntensityPct || 0}% (${escapeMapHtml(res.harmonicMode || 'Koherencja')}) · Intonacja ${(voiceTel?.effectivePitch ?? 1.25).toFixed(2)}x / Tempo ${(voiceTel?.effectiveRate ?? 1.02).toFixed(2)}x
          </span>
        </div>

        <div class="cmap-toolbar">
          <div class="cmap-filters">
            <button type="button" class="cmap-filter-btn ${this.filterLayer === 'all' ? 'active' : ''}" data-cmap-filter="all">Wszystko</button>
            <button type="button" class="cmap-filter-btn ${this.filterLayer === 'experience' ? 'active' : ''}" data-cmap-filter="experience">Doświadczenia (${st.experienceCount || 0})</button>
            <button type="button" class="cmap-filter-btn ${this.filterLayer === 'fact' ? 'active' : ''}" data-cmap-filter="fact">Fakty &amp; Encyklopedia (${st.factCount || 0})</button>
            <button type="button" class="cmap-filter-btn ${this.filterLayer === 'priority' ? 'active' : ''}" data-cmap-filter="priority">Priorytety (${st.priorityCount || 0})</button>
          </div>
          <div class="cmap-view-tools">
            <input type="text" class="cmap-search-input font-mono" id="cmap-search-${this.mode}" value="${escapeMapHtml(this.searchQuery)}" placeholder="Filtruj węzły..." autocomplete="off" />
            <button type="button" class="cmap-ctrl-btn font-mono" id="cmap-zoom-out-${this.mode}" title="Oddal">−</button>
            <button type="button" class="cmap-ctrl-btn font-mono" id="cmap-zoom-in-${this.mode}" title="Przybliż">+</button>
            <button type="button" class="cmap-ctrl-btn font-mono" id="cmap-reset-view-${this.mode}" title="Resetuj zoom i pozycje">Reset</button>
          </div>
        </div>

        <div class="cmap-workspace">
          <div class="cmap-stage" id="cmap-stage-${this.mode}">
            ${renderConsciousnessGraphSvgMarkup(layout, {
              selectedNodeId: this.selectedNodeId,
              hoveredNodeId: this.hoveredNodeId,
              filterLayer: this.filterLayer,
              searchQuery: this.searchQuery,
              transform: this.transform
            })}
            <div class="cmap-legend font-mono">
              <span><i class="cmap-dot exp"></i>Doświadczenia</span>
              <span><i class="cmap-dot fact"></i>Fakty / Encyklopedia</span>
              <span><i class="cmap-dot prio"></i>Priorytety</span>
              <span class="cmap-hint-inline">Przeciągnij węzeł · Scroll: zoom · Kliknij: ścieżka rezonansu</span>
            </div>
          </div>
          <aside class="cmap-inspector" id="cmap-inspector-${this.mode}">
            ${this.renderInspectorMarkup()}
          </aside>
        </div>
      </section>
    `;

    this.bindEvents();

    if (preserveSearchFocus) {
      const nextInput = this.container.querySelector(`#cmap-search-${this.mode}`);
      if (nextInput) {
        nextInput.focus();
        try {
          if (typeof selStart === 'number') nextInput.setSelectionRange(selStart, selStart);
        } catch {}
      }
    }
  }

  bindEvents() {
    if (!this.container || this.destroyed) return;

    const expandBtn = this.container.querySelector(`#cmap-btn-expand-${this.mode}`);
    if (expandBtn && this.onToggleExpand) {
      expandBtn.addEventListener('click', () => this.onToggleExpand());
    }

    this.container.querySelectorAll('[data-cmap-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.filterLayer = btn.getAttribute('data-cmap-filter') || 'all';
        this.render();
      });
    });

    const searchInput = this.container.querySelector(`#cmap-search-${this.mode}`);
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.render();
      });
    }

    const zoomOut = this.container.querySelector(`#cmap-zoom-out-${this.mode}`);
    const zoomIn = this.container.querySelector(`#cmap-zoom-in-${this.mode}`);
    const resetBtn = this.container.querySelector(`#cmap-reset-view-${this.mode}`);

    if (zoomOut) {
      zoomOut.addEventListener('click', () => {
        this.transform.k = clamp(this.transform.k - 0.18, 0.55, 2.2);
        this.applyViewportTransformOnly();
      });
    }
    if (zoomIn) {
      zoomIn.addEventListener('click', () => {
        this.transform.k = clamp(this.transform.k + 0.18, 0.55, 2.2);
        this.applyViewportTransformOnly();
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        this.transform = { x: 0, y: 0, k: 1.0 };
        this.userPositions.clear();
        this.refreshDataAndRender(true);
      });
    }

    const stage = this.container.querySelector(`#cmap-stage-${this.mode}`);
    const svg = stage?.querySelector('.cmap-svg-canvas');
    if (svg) {
      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 0.1 : -0.1;
        this.transform.k = clamp(this.transform.k + factor, 0.55, 2.2);
        this.applyViewportTransformOnly();
      }, { passive: false });

      svg.addEventListener('pointerdown', (e) => {
        const nodeGroup = e.target.closest?.('.cmap-node-group');
        const rect = svg.getBoundingClientRect();
        const svgScaleX = 920 / Math.max(1, rect.width);
        const svgScaleY = 490 / Math.max(1, rect.height);
        const ptX = (e.clientX - rect.left) * svgScaleX;
        const ptY = (e.clientY - rect.top) * svgScaleY;

        if (nodeGroup) {
          const nodeId = nodeGroup.getAttribute('data-node-id');
          const nodeObj = this.cachedLayout?.nodes?.find(n => n.id === nodeId);
          if (nodeObj) {
            this.dragState = {
              kind: 'node',
              nodeId,
              startClientX: e.clientX,
              startClientY: e.clientY,
              startGraphX: ptX,
              startGraphY: ptY,
              origNodeX: nodeObj.x,
              origNodeY: nodeObj.y,
              svgScaleX,
              svgScaleY,
              moved: false
            };
            try { svg.setPointerCapture(e.pointerId); } catch {}
          }
        } else {
          this.dragState = {
            kind: 'pan',
            startClientX: e.clientX,
            startClientY: e.clientY,
            origTx: this.transform.x,
            origTy: this.transform.y,
            svgScaleX,
            svgScaleY,
            moved: false
          };
          try { svg.setPointerCapture(e.pointerId); } catch {}
        }
      });

      svg.addEventListener('pointermove', (e) => {
        if (this.dragState) {
          const dx = (e.clientX - this.dragState.startClientX) * this.dragState.svgScaleX;
          const dy = (e.clientY - this.dragState.startClientY) * this.dragState.svgScaleY;
          if (Math.hypot(e.clientX - this.dragState.startClientX, e.clientY - this.dragState.startClientY) > 4) {
            this.dragState.moved = true;
          }
          if (this.dragState.kind === 'node') {
            const k = this.transform.k || 1;
            const newX = clamp(this.dragState.origNodeX + dx / k, 40, 880);
            const newY = clamp(this.dragState.origNodeY + dy / k, 36, 454);
            this.userPositions.set(this.dragState.nodeId, { x: newX, y: newY, pinnedByUser: true });
            const nodeObj = this.cachedLayout?.nodes?.find(n => n.id === this.dragState.nodeId);
            if (nodeObj) {
              nodeObj.x = newX;
              nodeObj.y = newY;
              nodeObj.pinnedByUser = true;
              this.render();
            }
          } else if (this.dragState.kind === 'pan') {
            this.transform.x = clamp(this.dragState.origTx + dx, -420, 420);
            this.transform.y = clamp(this.dragState.origTy + dy, -240, 240);
            this.applyViewportTransformOnly();
          }
          return;
        }

        const hoverGroup = e.target.closest?.('.cmap-node-group');
        const nextHover = hoverGroup ? hoverGroup.getAttribute('data-node-id') : null;
        if (nextHover !== this.hoveredNodeId) {
          this.hoveredNodeId = nextHover;
          this.render();
        }
      });

      const endDrag = (e) => {
        if (!this.dragState) return;
        const st = this.dragState;
        this.dragState = null;
        try { svg.releasePointerCapture(e.pointerId); } catch {}
        if (!st.moved && st.kind === 'node') {
          this.selectedNodeId = st.nodeId;
          this.render();
        }
      };
      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);
    }

    this.bindInspectorActions();
  }

  applyViewportTransformOnly() {
    const vp = this.container?.querySelector('.cmap-viewport-group');
    if (vp) {
      vp.setAttribute('transform', `translate(${this.transform.x.toFixed(1)}, ${this.transform.y.toFixed(1)}) scale(${this.transform.k.toFixed(3)})`);
    }
  }

  bindInspectorActions() {
    const inspector = this.container?.querySelector(`#cmap-inspector-${this.mode}`);
    if (!inspector) return;

    inspector.querySelectorAll('[data-cmap-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.selectedNodeId = btn.getAttribute('data-cmap-jump');
        this.render();
      });
    });

    const node = this.cachedLayout?.nodes?.find(n => n.id === this.selectedNodeId);
    if (!node) return;

    inspector.querySelectorAll('[data-cmap-prio-step]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const delta = Number(btn.getAttribute('data-cmap-prio-step')) || 0;
        const nextW = clamp((Number(node.weight) || 50) + delta, 10, 99);
        if (voiceEngine.setPriorityWeight) {
          await voiceEngine.setPriorityWeight(node.axisKey, nextW);
          this.refreshDataAndRender(false);
        }
      });
    });

    const lockBtn = inspector.querySelector('[data-cmap-prio-lock]');
    if (lockBtn) {
      lockBtn.addEventListener('click', async () => {
        if (voiceEngine.togglePriorityLock) {
          await voiceEngine.togglePriorityLock(node.axisKey);
          this.refreshDataAndRender(false);
        }
      });
    }

    const arBtn = inspector.querySelector('[data-cmap-trigger-ar]');
    if (arBtn) {
      arBtn.addEventListener('click', () => {
        if (this.onTriggerAR) {
          this.onTriggerAR(node);
        } else if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('ekotone:switch-ar-and-trigger'));
        }
      });
    }

    const pinBtn = inspector.querySelector('[data-cmap-exp-pin]');
    if (pinBtn) {
      pinBtn.addEventListener('click', async () => {
        const raw = pinBtn.getAttribute('data-cmap-exp-pin');
        const id = /^\d+$/.test(raw) ? Number(raw) : raw;
        if (voiceEngine.toggleExperiencePin) {
          await voiceEngine.toggleExperiencePin(id);
          this.refreshDataAndRender(false);
        }
      });
    }

    const delBtn = inspector.querySelector('[data-cmap-exp-del]');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        const raw = delBtn.getAttribute('data-cmap-exp-del');
        const id = /^\d+$/.test(raw) ? Number(raw) : raw;
        if (voiceEngine.deleteExperienceById) {
          await voiceEngine.deleteExperienceById(id);
          this.selectedNodeId = null;
          this.refreshDataAndRender(true);
        }
      });
    }

    const askBtn = inspector.querySelector('[data-cmap-ask-fact]');
    if (askBtn && this.onAskEkotone) {
      askBtn.addEventListener('click', () => {
        this.onAskEkotone(`Opowiedz mi o powiązaniu w Twojej świadomości: ${node.fullTitle}`);
      });
    }

    const resVoiceBtn = inspector.querySelector('[data-cmap-resonate-voice]');
    if (resVoiceBtn) {
      resVoiceBtn.addEventListener('click', () => {
        const phrase = node.kind === 'fact'
          ? `W mojej mapie świadomości pojęcie ${node.fullTitle} rezonuje z doświadczeniami z siłą ${Math.round((node.resonanceScore || 0.5) * 100)} procent.`
          : `Pamiętam ten impuls doświadczenia: ${node.label}. Kształtuje on moje priorytety instrukcji systemowej.`;
        const targetEmo = node.kind === 'fact' ? 'curious' : 'reflective';
        if (voiceEngine.previewEmotionSpeech) {
          voiceEngine.previewEmotionSpeech(targetEmo, phrase);
        }
      });
    }
  }

  destroy() {
    this.destroyed = true;
    if (typeof this.unsubscribeExp === 'function') this.unsubscribeExp();
    if (typeof this.unsubscribeVoice === 'function') this.unsubscribeVoice();
    if (typeof this.unsubscribeDB === 'function') this.unsubscribeDB();
  }
}
