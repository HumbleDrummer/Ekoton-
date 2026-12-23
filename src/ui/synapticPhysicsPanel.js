// synapticPhysicsPanel.js — Panel Uczenia Głosu z Fizyki Futra i Dynamicznymi Wagami Synaps
// Dostępny jako:
// 1. Widok zakładki „Synapsy Fizyki” w Laboratorium Neurogłosu oraz Studio Głosu
// 2. Pływające, nieblokujące okno „Synapsy Fizyki 3D” obok sceny 3D
// 3. Synchronizowane źródło dla kompaktowych suwaków w rozwijanym pasku zabawy
// Bezpieczna konstrukcja DOM (wyłącznie createElement / textContent — brak innerHTML).

import {
  synapticPhysicsEngine,
  SYNAPSE_CHANNELS,
  SYNAPSE_PRESETS,
  SYNAPTIC_MIN_WEIGHT,
  SYNAPTIC_MAX_WEIGHT
} from '../ai/synapticPhysicsEngine.js';
import { neuroVoiceTelemetry } from '../ai/neuroVoiceTelemetry.js';
import { getLang, subscribeLang } from '../config/i18n.js';

/** @type {HTMLElement | null} */
let floatingWinEl = null;
/** @type {(() => void) | null} */
let floatingCleanup = null;

/**
 * @param {string} tag
 * @param {string} [text]
 * @param {string} [css]
 * @param {string} [className]
 */
function el(tag, text, css, className) {
  const node = document.createElement(tag);
  if (typeof text === 'string' && text !== '') node.textContent = text;
  if (css) node.style.cssText = css;
  if (className) node.className = className;
  return node;
}

/**
 * Renderuje pełny interaktywny panel synaps fizyki futra w podanym kontenerze.
 * @param {HTMLElement} host
 * @param {{ embedded?: boolean, onGravityChange?: (g: number) => void }} [options]
 * @returns {() => void}
 */
export function renderSynapticPhysicsView(host, options = {}) {
  host.replaceChildren();
  const isEn = getLang() === 'en';
  const wrap = el('div', undefined, 'display:flex;flex-direction:column;gap:14px;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;');

  // 1. Nagłówek i Presety
  const topCard = el('div', undefined, 'background:rgba(15,23,42,0.92);border:1px solid #334155;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:10px;');
  const titleRow = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;');
  const tGroup = el('div');
  tGroup.appendChild(el('h3', isEn ? '⚡ Fur Physics → Voice Synapses' : '⚡ Synapsy Fizyki Futra → Uczenie Głosu', 'margin:0 0 3px 0;font-size:16px;color:#38bdf8;font-weight:700;'));
  tGroup.appendChild(el('p', isEn
    ? 'Live synaptic weights coupling wind, touch, gravity, and quantum entanglement to voice formants and phoneme mastery.'
    : 'Dynamiczne wagi synaps łączące wiatr, dotyk, grawitację i kwantowe splątanie z barwą głosu oraz nauką fonemów.',
    'margin:0;font-size:12px;color:#94a3b8;'
  ));

  const adaptBadge = el('span', '', 'padding:4px 10px;border-radius:8px;background:rgba(167,139,250,0.16);border:1px solid #a78bfa;color:#ddd6fe;font-size:11.5px;font-weight:700;font-variant-numeric:tabular-nums;');
  titleRow.append(tGroup, adaptBadge);
  topCard.appendChild(titleRow);

  const presetRow = el('div', undefined, 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;');
  presetRow.appendChild(el('span', isEn ? 'Presets:' : 'Presety:', 'font-size:11.5px;color:#94a3b8;font-weight:600;margin-right:2px;'));
  /** @type {Array<{ id: string, btn: HTMLButtonElement }>} */
  const presetBtns = [];
  for (const preset of SYNAPSE_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'syn-preset-btn';
    btn.dataset.preset = preset.id;
    btn.textContent = isEn ? preset.labelEn : preset.labelPl;
    btn.style.cssText = 'padding:6px 11px;min-height:36px;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:12px;font-weight:600;cursor:pointer;';
    btn.addEventListener('click', () => {
      synapticPhysicsEngine.applyPreset(preset.id);
    });
    presetRow.appendChild(btn);
    presetBtns.push({ id: preset.id, btn });
  }
  topCard.appendChild(presetRow);
  wrap.appendChild(topCard);

  // 2. Wizualizacja sieci neuronowej 4x4 (Canvas 2D)
  const netCard = el('div', undefined, 'background:#090d16;border:1px solid #1e293b;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;');
  const netHeader = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;font-size:12px;');
  netHeader.appendChild(el('span', isEn ? 'Live 4×4 Synaptic Signal Flow' : 'Przepływ sygnałów sieci synaptycznej 4×4', 'font-weight:700;color:#e2e8f0;'));
  const domBadge = el('span', '', 'color:#38bdf8;font-weight:600;font-variant-numeric:tabular-nums;');
  netHeader.appendChild(domBadge);
  const netCanvas = document.createElement('canvas');
  netCanvas.width = 760;
  netCanvas.height = 200;
  netCanvas.style.cssText = 'width:100%;height:180px;display:block;border-radius:8px;background:#07090e;border:1px solid #1e293b;';
  netCard.append(netHeader, netCanvas);
  wrap.appendChild(netCard);

  // 3. Kafelki 4 kanałów synaptycznych z dynamicznymi suwakami wag i impulsami testowymi
  const grid = el('div', undefined, 'display:grid;grid-template-columns:repeat(auto-fit,minmax(235px,1fr));gap:10px;');
  /** @type {Record<string, { slider: HTMLInputElement, valLabel: HTMLElement, actFill: HTMLElement, hitsLabel: HTMLElement, multLabel: HTMLElement }>} */
  const chRefs = {};

  for (const ch of SYNAPSE_CHANNELS) {
    const card = el('div', undefined, `background:#0f172a;border:1px solid #1e293b;border-top:3px solid ${ch.color};border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;`);
    const head = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;gap:6px;');
    head.appendChild(el('span', `${ch.icon} ${isEn ? ch.labelEn : ch.labelPl}`, 'font-size:13.5px;font-weight:700;color:#f8fafc;'));
    const valLabel = el('span', '100%', `font-size:13px;font-weight:700;color:${ch.color};font-variant-numeric:tabular-nums;font-family:monospace;`);
    head.appendChild(valLabel);

    const desc = el('div', isEn ? ch.descEn : ch.descPl, 'font-size:11.5px;color:#94a3b8;line-height:1.35;');

    const slider = document.createElement('input');
    slider.id = `synapse-weight-${ch.id}`;
    slider.type = 'range';
    slider.min = String(SYNAPTIC_MIN_WEIGHT);
    slider.max = String(SYNAPTIC_MAX_WEIGHT);
    slider.step = '0.05';
    slider.setAttribute('aria-label', `${isEn ? ch.labelEn : ch.labelPl} synapse weight`);
    slider.style.cssText = `width:100%;accent-color:${ch.color};cursor:pointer;min-height:28px;`;
    slider.addEventListener('input', () => {
      synapticPhysicsEngine.setWeight(ch.id, Number(slider.value), true);
    });

    const actTrack = el('div', undefined, 'width:100%;height:6px;background:#07090e;border-radius:999px;overflow:hidden;border:1px solid #1e293b;');
    const actFill = el('div', undefined, `height:100%;width:15%;background:${ch.color};border-radius:999px;transition:width 120ms linear;`);
    actTrack.appendChild(actFill);

    const metaRow = el('div', undefined, 'display:flex;justify-content:space-between;font-size:10.5px;color:#94a3b8;font-variant-numeric:tabular-nums;');
    const hitsLabel = el('span', '0 imp.');
    const multLabel = el('span', '1.0×');
    metaRow.append(hitsLabel, multLabel);

    const phonRow = el('div', `${isEn ? 'Phonemes' : 'Fonemy'}: ${ch.targetPhonemes.join(', ')}`, 'font-size:10.5px;color:#cbd5e1;font-family:monospace;');

    const pulseBtn = document.createElement('button');
    pulseBtn.id = `synapse-pulse-${ch.id}`;
    pulseBtn.type = 'button';
    pulseBtn.textContent = isEn ? `⚡ Test ${ch.shortEn} impulse` : `⚡ Impuls: ${ch.shortPl}`;
    pulseBtn.style.cssText = `padding:8px 10px;min-height:40px;border-radius:8px;border:1px solid ${ch.color};background:rgba(15,23,42,0.8);color:#f8fafc;font-size:12px;font-weight:700;cursor:pointer;`;
    pulseBtn.addEventListener('click', () => {
      neuroVoiceTelemetry.triggerSynapseChannelPulse(ch.id, 1.25, true);
    });

    card.append(head, desc, slider, actTrack, metaRow, phonRow, pulseBtn);
    grid.appendChild(card);
    chRefs[ch.id] = { slider, valLabel, actFill, hitsLabel, multLabel };
  }
  wrap.appendChild(grid);

  // 4. Autouczenie Hebba + Grawitacja futra + Live Modulatory Akustyczne
  const controlRow = el('div', undefined, 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:10px;');

  const hebbCard = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;');
  const hebbHead = el('label', undefined, 'display:flex;align-items:center;gap:8px;cursor:pointer;font-size:13px;font-weight:700;color:#e2e8f0;');
  const hebbToggle = document.createElement('input');
  hebbToggle.id = 'synapse-hebbian-toggle';
  hebbToggle.type = 'checkbox';
  hebbToggle.style.cssText = 'width:18px;height:18px;accent-color:#a78bfa;cursor:pointer;';
  hebbToggle.addEventListener('change', () => {
    synapticPhysicsEngine.setHebbianEnabled(hebbToggle.checked);
  });
  hebbHead.append(hebbToggle, el('span', isEn ? 'Hebbian Auto-Learning (active)' : 'Autouczenie Hebba (adaptacja wag)'));

  const lrWrap = el('div', undefined, 'display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;color:#cbd5e1;');
  const lrLabel = el('span', 'η = 0.06', 'font-family:monospace;font-variant-numeric:tabular-nums;min-width:68px;');
  const lrSlider = document.createElement('input');
  lrSlider.id = 'synapse-learning-rate';
  lrSlider.type = 'range';
  lrSlider.min = '0.01';
  lrSlider.max = '0.20';
  lrSlider.step = '0.01';
  lrSlider.style.cssText = 'flex:1;accent-color:#a78bfa;cursor:pointer;';
  lrSlider.addEventListener('input', () => {
    synapticPhysicsEngine.setLearningRate(Number(lrSlider.value));
  });
  lrWrap.append(el('span', isEn ? 'Rate' : 'Tempo'), lrSlider, lrLabel);

  const gravWrap = el('div', undefined, 'display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:12px;color:#cbd5e1;');
  const gravLabel = el('span', '2.8G', 'font-family:monospace;font-variant-numeric:tabular-nums;min-width:68px;color:#fbbf24;');
  const gravSlider = document.createElement('input');
  gravSlider.id = 'synapse-gravity-force';
  gravSlider.type = 'range';
  gravSlider.min = '0.5';
  gravSlider.max = '6.0';
  gravSlider.step = '0.1';
  gravSlider.style.cssText = 'flex:1;accent-color:#f59e0b;cursor:pointer;';
  gravSlider.addEventListener('input', () => {
    const val = Number(gravSlider.value);
    synapticPhysicsEngine.setGravityForce(val);
    options.onGravityChange?.(val);
  });
  gravWrap.append(el('span', isEn ? 'Fur G' : 'Graw. G'), gravSlider, gravLabel);

  hebbCard.append(hebbHead, lrWrap, gravWrap);

  const modCard = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px;');
  modCard.appendChild(el('span', isEn ? 'Live Acoustic Modulation' : 'Wpływ na syntezator głosu (na żywo)', 'font-size:13px;font-weight:700;color:#6ee7b7;'));
  const modGrid = el('div', undefined, 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-family:monospace;font-size:11.5px;font-variant-numeric:tabular-nums;');
  const mPitch = createMiniStat('F0 ×', '1.00');
  const mRate = createMiniStat(isEn ? 'Rate ×' : 'Tempo ×', '1.00');
  const mNasal = createMiniStat(isEn ? 'Nasal' : 'Nosow.', '1.00');
  const mSib = createMiniStat(isEn ? 'Noise' : 'Szum', '1.00');
  const mVib = createMiniStat(isEn ? 'Vibrato' : 'Wibrato', '0.40');
  const mLearn = createMiniStat(isEn ? 'Learn ×' : 'Nauka ×', '1.10');
  modGrid.append(mPitch.box, mRate.box, mNasal.box, mSib.box, mVib.box, mLearn.box);

  const toolsRow = el('div', undefined, 'display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;');
  const expBtn = el('button', isEn ? '💾 Export JSON' : '💾 Eksport JSON', 'padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:11px;cursor:pointer;');
  expBtn.addEventListener('click', () => {
    const blob = new Blob([synapticPhysicsEngine.exportProfileJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ekotone_synaptic_weights_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
  const impBtn = el('button', isEn ? '📂 Import' : '📂 Import', 'padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:11px;cursor:pointer;');
  impBtn.addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0];
      if (!f) return;
      const res = synapticPhysicsEngine.importProfileJson(await f.text());
      if (!res.success) {
        statusLine.textContent = res.error || 'Import error';
        statusLine.style.color = '#fca5a5';
      } else {
        statusLine.textContent = isEn ? 'Synaptic weights imported.' : 'Zaimportowano wagi synaps.';
        statusLine.style.color = '#6ee7b7';
      }
    });
    inp.click();
  });
  const rstBtn = el('button', isEn ? '↺ Reset' : '↺ Reset', 'padding:6px 10px;border-radius:6px;border:1px solid #7f1d1d;background:rgba(127,29,29,0.3);color:#fca5a5;font-size:11px;cursor:pointer;');
  rstBtn.addEventListener('click', () => {
    synapticPhysicsEngine.resetToFactory();
    options.onGravityChange?.(2.8);
    statusLine.textContent = isEn ? 'Reset to balanced defaults.' : 'Przywrócono domyślne wagi synaps.';
    statusLine.style.color = '#fde68a';
  });
  toolsRow.append(expBtn, impBtn, rstBtn);

  const statusLine = el('div', '', 'font-size:11px;min-height:14px;color:#94a3b8;');
  modCard.append(modGrid, toolsRow, statusLine);

  controlRow.append(hebbCard, modCard);
  wrap.appendChild(controlRow);

  // 5. Krótki dziennik ostatnich impulsów synaptycznych
  const logCard = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:6px;');
  logCard.appendChild(el('span', isEn ? 'Recent Synaptic Adaptations' : 'Ostatnie adaptacje synaps', 'font-size:12.5px;font-weight:700;color:#38bdf8;'));
  const logList = el('div', undefined, 'max-height:120px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;font-family:monospace;font-size:11px;');
  logCard.appendChild(logList);
  wrap.appendChild(logCard);

  host.appendChild(wrap);

  /**
   * @param {ReturnType<import('../ai/synapticPhysicsEngine.js').SynapticPhysicsEngine['getSnapshot']>} snap
   */
  const drawNetwork = (snap) => {
    const ctx = netCanvas.getContext('2d');
    if (!ctx) return;
    const w = netCanvas.width;
    const h = netCanvas.height;
    ctx.clearRect(0, 0, w, h);

    const outNodes = [
      { label: isEn ? 'Pitch F0' : 'Ton F0', color: '#38bdf8', val: snap.modulation.pitchMultiplier },
      { label: isEn ? 'Formants' : 'Formanty', color: '#10b981', val: snap.modulation.warmthHz },
      { label: isEn ? 'Air/Nasal' : 'Szum/Nos', color: '#f59e0b', val: (snap.modulation.sibilanceCrispness + snap.modulation.nasalityGain) * 0.5 },
      { label: isEn ? 'Vibrato' : 'Wibrato', color: '#a78bfa', val: snap.modulation.vibratoDepth }
    ];

    const leftX = 148;
    const rightX = w - 148;
    const gap = (h - 44) / 3;

    // Matrix weights: each physics input strongly routes to its primary output and cross-couples others
    const routeMatrix = [
      [0.45, 0.25, 0.95, 0.35], // wind
      [0.35, 0.95, 0.70, 0.25], // touch
      [0.75, 0.40, 0.50, 0.15], // gravity
      [0.80, 0.45, 0.55, 0.95]  // quantum
    ];

    // Draw edges
    SYNAPSE_CHANNELS.forEach((ch, i) => {
      const y1 = 22 + i * gap;
      const weight = snap.weights[ch.id] ?? 1.0;
      const act = snap.activations[ch.id] ?? 0.1;
      outNodes.forEach((out, j) => {
        const y2 = 22 + j * gap;
        const strength = routeMatrix[i][j] * (weight / 2.0);
        const alpha = Math.min(0.95, 0.12 + strength * 0.5 + act * 0.35);
        ctx.strokeStyle = ch.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = Math.max(0.8, 1.0 + strength * 4.2 + act * 2.0);
        ctx.beginPath();
        ctx.moveTo(leftX, y1);
        ctx.bezierCurveTo(leftX + 160, y1, rightX - 160, y2, rightX, y2);
        ctx.stroke();
        void out;
      });
    });
    ctx.globalAlpha = 1;

    // Draw left nodes (physics stimuli)
    SYNAPSE_CHANNELS.forEach((ch, i) => {
      const y = 22 + i * gap;
      const act = snap.activations[ch.id] ?? 0;
      const weight = snap.weights[ch.id] ?? 1;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = 2 + act * 2.2;
      ctx.beginPath();
      ctx.arc(leftX, y, 10 + act * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${ch.shortPl === 'Grawit.' && isEn ? 'Gravity' : (isEn ? ch.shortEn : ch.shortPl)} ${Math.round(weight * 100)}%`, leftX - 18, y + 4);
    });

    // Draw right nodes (acoustic targets)
    outNodes.forEach((out, j) => {
      const y = 22 + j * gap;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = out.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rightX, y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${out.label} (${out.val.toFixed(2)})`, rightX + 18, y + 4);
    });
  };

  const unsub = synapticPhysicsEngine.subscribe((snap) => {
    adaptBadge.textContent = isEn
      ? `Adaptations: ${snap.adaptationCount}`
      : `Adaptacje: ${snap.adaptationCount}`;
    const domDef = SYNAPSE_CHANNELS.find((c) => c.id === snap.modulation.dominantChannel);
    domBadge.textContent = domDef
      ? `${isEn ? 'Dominant' : 'Dominuje'}: ${domDef.icon} ${isEn ? domDef.shortEn : domDef.shortPl}`
      : '';

    for (const p of presetBtns) {
      const active = snap.activePresetId === p.id;
      p.btn.style.background = active ? '#0284c7' : '#1e293b';
      p.btn.style.borderColor = active ? '#38bdf8' : '#334155';
      p.btn.style.color = active ? '#fff' : '#cbd5e1';
      p.btn.setAttribute('aria-pressed', String(active));
    }

    for (const ch of SYNAPSE_CHANNELS) {
      const ref = chRefs[ch.id];
      const w = snap.weights[ch.id] ?? 1;
      const a = snap.activations[ch.id] ?? 0;
      if (document.activeElement !== ref.slider) {
        ref.slider.value = String(w);
      }
      ref.valLabel.textContent = `${Math.round(w * 100)}%`;
      ref.actFill.style.width = `${Math.max(4, Math.min(100, Math.round(a * 100)))}%`;
      ref.hitsLabel.textContent = `${snap.hitCounts[ch.id] || 0} imp.`;
      ref.multLabel.textContent = `${synapticPhysicsEngine.getChannelLearningMultiplier(ch.id).toFixed(2)}×`;
    }

    hebbToggle.checked = snap.hebbianEnabled;
    if (document.activeElement !== lrSlider) lrSlider.value = String(snap.learningRate);
    lrLabel.textContent = `η = ${snap.learningRate.toFixed(2)}`;
    if (document.activeElement !== gravSlider) gravSlider.value = String(snap.gravityForce);
    gravLabel.textContent = `${snap.gravityForce.toFixed(1)}G`;

    mPitch.val.textContent = `${snap.modulation.pitchMultiplier.toFixed(2)}`;
    mRate.val.textContent = `${snap.modulation.rateMultiplier.toFixed(2)}`;
    mNasal.val.textContent = `${snap.modulation.nasalityGain.toFixed(2)}`;
    mSib.val.textContent = `${snap.modulation.sibilanceCrispness.toFixed(2)}`;
    mVib.val.textContent = `${snap.modulation.vibratoDepth.toFixed(2)}`;
    mLearn.val.textContent = `${snap.modulation.learningMultiplier.toFixed(2)}`;

    drawNetwork(snap);

    logList.replaceChildren();
    if (!snap.pulseHistory.length) {
      logList.appendChild(el('div', isEn ? 'Interact with fur or click a Test impulse button.' : 'Poruszaj futerkiem, wywołaj salto/kolaps lub kliknij przycisk testowy.', 'color:#64748b;font-style:italic;'));
    } else {
      for (const item of snap.pulseHistory.slice(0, 6)) {
        const def = SYNAPSE_CHANNELS.find((c) => c.id === item.channel);
        const row = el('div', undefined, `padding:3px 7px;border-radius:4px;background:#1e293b;border-left:3px solid ${def?.color || '#38bdf8'};display:flex;justify-content:space-between;gap:6px;`);
        row.appendChild(el('span', `${item.timeFormatted} ${def?.icon || ''} ${isEn ? def?.shortEn : def?.shortPl} (${Math.round(item.intensity * 100)}%)`, 'color:#cbd5e1;'));
        const deltaTxt = item.delta > 0 ? `+${(item.delta * 100).toFixed(1)}%` : '0%';
        row.appendChild(el('span', `w=${Math.round(item.weightAfter * 100)}% (${deltaTxt})`, `color:${def?.color || '#6ee7b7'};font-weight:700;`));
        logList.appendChild(row);
      }
    }
  });

  const decayTimer = window.setInterval(() => {
    synapticPhysicsEngine.decayActivations(0.45);
  }, 450);

  return () => {
    unsub();
    window.clearInterval(decayTimer);
  };
}

/**
 * @param {string} label
 * @param {string} initial
 */
function createMiniStat(label, initial) {
  const box = el('div', undefined, 'background:#1e293b;border:1px solid #334155;border-radius:6px;padding:6px;display:flex;flex-direction:column;gap:2px;');
  box.appendChild(el('span', label, 'font-size:10px;color:#94a3b8;'));
  const val = el('span', initial, 'font-size:12.5px;font-weight:700;color:#f8fafc;');
  box.appendChild(val);
  return { box, val };
}

/**
 * Otwiera kompaktowe, nieblokujące okno pływające „Synapsy Fizyki 3D” obok sceny 3D.
 * @param {{ onGravityChange?: (g: number) => void, onOpenLab?: () => void }} [options]
 */
export function openSynapticFloatingWindow(options = {}) {
  if (floatingWinEl) {
    floatingWinEl.hidden = false;
    return;
  }

  const win = document.createElement('aside');
  win.id = 'ekotone-synaptic-floating-window';
  win.className = 'synaptic-floating-window';
  win.setAttribute('role', 'region');
  win.setAttribute('aria-label', 'Synapsy Fizyki 3D');
  win.style.cssText = 'position:fixed;top:122px;right:14px;width:296px;max-width:calc(100vw - 24px);z-index:937;background:rgba(9,13,22,0.92);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid #334155;border-radius:14px;padding:12px;box-shadow:0 16px 40px rgba(0,0,0,0.62);color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;gap:9px;';

  const isEn = getLang() === 'en';
  const header = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;gap:6px;');
  const title = el('span', isEn ? '⚡ 3D Fur Synapses' : '⚡ Synapsy Fizyki 3D', 'font-size:12.5px;font-weight:700;color:#38bdf8;');
  const hBtns = el('div', undefined, 'display:flex;gap:4px;');

  const expandBtn = document.createElement('button');
  expandBtn.type = 'button';
  expandBtn.textContent = '⤢';
  expandBtn.title = isEn ? 'Open full Synapses Lab' : 'Otwórz pełne Laboratorium Synaps';
  expandBtn.style.cssText = 'padding:4px 8px;min-height:32px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:12px;cursor:pointer;';
  expandBtn.addEventListener('click', () => {
    closeSynapticFloatingWindow();
    options.onOpenLab?.();
  });

  const closeBtn = document.createElement('button');
  closeBtn.id = 'synaptic-float-close';
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', isEn ? 'Close floating synapses window' : 'Zamknij okno synaps');
  closeBtn.style.cssText = 'padding:4px 8px;min-height:32px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:12px;cursor:pointer;';
  closeBtn.addEventListener('click', () => closeSynapticFloatingWindow());

  hBtns.append(expandBtn, closeBtn);
  header.append(title, hBtns);
  win.appendChild(header);

  /** @type {Record<string, { slider: HTMLInputElement, pct: HTMLElement, bar: HTMLElement }>} */
  const rowRefs = {};
  for (const ch of SYNAPSE_CHANNELS) {
    const r = el('div', undefined, 'display:flex;flex-direction:column;gap:3px;');
    const lbl = el('div', undefined, 'display:flex;justify-content:space-between;font-size:11.5px;');
    lbl.appendChild(el('span', `${ch.icon} ${isEn ? ch.shortEn : ch.shortPl}`, 'font-weight:600;color:#e2e8f0;'));
    const pct = el('span', '100%', `font-family:monospace;font-weight:700;color:${ch.color};font-variant-numeric:tabular-nums;`);
    pct.id = `synaptic-float-pct-${ch.id}`;
    lbl.appendChild(pct);

    const slider = document.createElement('input');
    slider.id = `synaptic-float-weight-${ch.id}`;
    slider.type = 'range';
    slider.min = String(SYNAPTIC_MIN_WEIGHT);
    slider.max = String(SYNAPTIC_MAX_WEIGHT);
    slider.step = '0.05';
    slider.setAttribute('aria-label', `${isEn ? ch.labelEn : ch.labelPl} floating weight`);
    slider.style.cssText = `width:100%;accent-color:${ch.color};cursor:pointer;margin:0;`;
    slider.addEventListener('input', () => {
      synapticPhysicsEngine.setWeight(ch.id, Number(slider.value), true);
    });

    const track = el('div', undefined, 'height:4px;background:#07090e;border-radius:999px;overflow:hidden;');
    const bar = el('div', undefined, `height:100%;width:15%;background:${ch.color};transition:width 120ms linear;`);
    track.appendChild(bar);

    r.append(lbl, slider, track);
    win.appendChild(r);
    rowRefs[ch.id] = { slider, pct, bar };
  }

  const presetStrip = el('div', undefined, 'display:flex;gap:4px;flex-wrap:wrap;');
  /** @type {Array<{ id: string, btn: HTMLButtonElement }>} */
  const pBtns = [];
  for (const p of SYNAPSE_PRESETS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = isEn ? p.labelEn : p.labelPl;
    b.style.cssText = 'flex:1 1 auto;padding:4px 6px;min-height:28px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:10.5px;font-weight:600;cursor:pointer;';
    b.addEventListener('click', () => synapticPhysicsEngine.applyPreset(p.id));
    presetStrip.appendChild(b);
    pBtns.push({ id: p.id, btn: b });
  }
  win.appendChild(presetStrip);

  const hebbRow = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#94a3b8;padding-top:2px;border-top:1px solid #1e293b;');
  const hebbLbl = el('label', undefined, 'display:flex;align-items:center;gap:6px;cursor:pointer;color:#cbd5e1;');
  const hebbChk = document.createElement('input');
  hebbChk.type = 'checkbox';
  hebbChk.style.cssText = 'accent-color:#a78bfa;cursor:pointer;';
  hebbChk.addEventListener('change', () => synapticPhysicsEngine.setHebbianEnabled(hebbChk.checked));
  hebbLbl.append(hebbChk, el('span', isEn ? 'Hebbian' : 'Hebb'));
  const modReadout = el('span', 'F0 1.00×', 'font-family:monospace;color:#6ee7b7;font-variant-numeric:tabular-nums;');
  hebbRow.append(hebbLbl, modReadout);
  win.appendChild(hebbRow);

  document.body.appendChild(win);
  floatingWinEl = win;

  const unsub = synapticPhysicsEngine.subscribe((snap) => {
    for (const ch of SYNAPSE_CHANNELS) {
      const ref = rowRefs[ch.id];
      if (document.activeElement !== ref.slider) ref.slider.value = String(snap.weights[ch.id]);
      ref.pct.textContent = `${Math.round(snap.weights[ch.id] * 100)}%`;
      ref.bar.style.width = `${Math.max(4, Math.min(100, Math.round(snap.activations[ch.id] * 100)))}%`;
    }
    for (const pb of pBtns) {
      const act = snap.activePresetId === pb.id;
      pb.btn.style.background = act ? '#0284c7' : '#1e293b';
      pb.btn.style.borderColor = act ? '#38bdf8' : '#334155';
      pb.btn.style.color = act ? '#fff' : '#cbd5e1';
    }
    hebbChk.checked = snap.hebbianEnabled;
    modReadout.textContent = `F0 ${snap.modulation.pitchMultiplier.toFixed(2)}× · G ${snap.gravityForce.toFixed(1)}`;
  });

  const unsubLang = subscribeLang(() => {
    const en = getLang() === 'en';
    title.textContent = en ? '⚡ 3D Fur Synapses' : '⚡ Synapsy Fizyki 3D';
  });

  floatingCleanup = () => {
    unsub();
    unsubLang();
  };
}

export function closeSynapticFloatingWindow() {
  if (floatingCleanup) {
    floatingCleanup();
    floatingCleanup = null;
  }
  if (floatingWinEl) {
    floatingWinEl.remove();
    floatingWinEl = null;
  }
}

/**
 * @param {boolean} [forceState]
 * @param {{ onGravityChange?: (g: number) => void, onOpenLab?: () => void }} [options]
 */
export function toggleSynapticFloatingWindow(forceState, options = {}) {
  if (floatingWinEl) {
    if (forceState === true) return true;
    closeSynapticFloatingWindow();
    return false;
  }
  if (forceState === false) return false;
  openSynapticFloatingWindow(options);
  return true;
}
