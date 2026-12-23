// @ts-nocheck -- TODO: migrate to strict checkJs
// neuroVoiceMonitorModal.js — Laboratorium i Panel Monitorowania Fundamentu Neurogłosu Ekotone 3D
// Wizualizuje proces autonomicznego uczenia się fonemów, tonów i wypowiedzi bytów z interakcji symulacji.
// Zapewnia 3 tryby widoku: pełne okno modalne, zakładkę w Voice Studio oraz pływający mini-HUD na ekranie 3D.
// Bezpieczna konstrukcja DOM (wyłącznie createElement / textContent — brak innerHTML, zero XSS).

import { neuroVoiceTelemetry } from '../ai/neuroVoiceTelemetry.js';
import { ekotoneVoiceModule, SPEECH_LEVELS } from '../ai/ekotoneVoiceModule.js';
import { polishNeuroSynth } from '../sound/polishNeuroSynth.js';
import { getLang, subscribeLang, t } from '../config/i18n.js';
import { renderSynapticPhysicsView } from './synapticPhysicsPanel.js';

let modalOverlay = null;
let compactHudElement = null;
/** @type {{ onGravityChange?: (g: number) => void }} */
let neuroVoiceHooks = {};

/**
 * Registers runtime hooks for the Neuro-Voice modal (e.g., live GPU fur gravity coupling).
 * @param {{ onGravityChange?: (g: number) => void }} hooks
 */
export function setNeuroVoiceHooks(hooks = {}) {
  neuroVoiceHooks = { ...neuroVoiceHooks, ...hooks };
}

function el(tag, text, css, className) {
  const node = document.createElement(tag);
  if (typeof text === 'string' && text !== '') node.textContent = text;
  if (css) node.style.cssText = css;
  if (className) node.className = className;
  return node;
}

/**
 * Renderuje kompletny widok panelu fundamentu neurogłosu do wskazanego kontenera.
 * Może być osadzony w oknie modalnym, zakładce VoiceStudio lub osobnym widoku.
 * @param {HTMLElement} host
 * @param {object} [options]
 */
export function renderNeuroVoiceView(host, options = {}) {
  host.replaceChildren();

  const isEn = getLang() === 'en';
  const isEmbedded = Boolean(options.embedded);

  const mainWrap = el('div', undefined, 'display:flex;flex-direction:column;gap:16px;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;');

  // 1. Pasek Statusu i Poziomu Mowy
  const headerCard = el('div', undefined, 'background:linear-gradient(135deg,rgba(15,23,42,0.95),rgba(30,41,59,0.85));border:1px solid #334155;border-radius:14px;padding:16px;display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;');
  
  const titleGroup = el('div');
  const h = el('h3', isEn ? '🧠 Neuro-Voice Foundation Lab' : '🧠 Fundament Neurogłosu & Telemetria Uczenia', 'margin:0 0 4px 0;font-size:17px;color:#38bdf8;font-weight:700;');
  const sub = el('p', isEn 
    ? 'Autonomous learning of Polish phonemes, larynx F0 tones, and F1–F3 formants driven by 3D physics interactions.' 
    : 'Autonomiczne uczenie się fonemów polskich, tonu krtaniowego F0 i formantów F1–F3 z fizyki symulacji 3D.',
    'margin:0;font-size:12.5px;color:#94a3b8;'
  );
  titleGroup.append(h, sub);

  const statsBadge = el('div', undefined, 'display:flex;gap:10px;align-items:center;flex-wrap:wrap;');
  const masteryBadge = el('div', '', 'padding:6px 12px;background:rgba(16,185,129,0.15);border:1px solid #10b981;border-radius:8px;font-size:12px;font-weight:700;color:#6ee7b7;');
  const xpBadge = el('div', '', 'padding:6px 12px;background:rgba(251,191,36,0.15);border:1px solid #f59e0b;border-radius:8px;font-size:12px;font-weight:700;color:#fde68a;');
  statsBadge.append(masteryBadge, xpBadge);

  headerCard.append(titleGroup, statsBadge);
  mainWrap.appendChild(headerCard);

  // 2. Kafelki Bieżącej Telemetrii Akustycznej (F0, F1, F2, F3, Aktywny Fonem, Bodziec)
  const strip = el('div', undefined, 'display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;');
  
  const cardF0 = createMetricCard('Krtań F0', '210 Hz', '#38bdf8');
  const cardFormants = createMetricCard('Formanty F1 / F2', '540 / 1480 Hz', '#a78bfa');
  const cardPhoneme = createMetricCard('Aktywny Fonem', '[a] /a/', '#34d399');
  const cardStimulus = createMetricCard('Ostatni Bodziec', 'Głaskanie (pet)', '#fbbf24');
  strip.append(cardF0.container, cardFormants.container, cardPhoneme.container, cardStimulus.container);
  mainWrap.appendChild(strip);

  // 3. Główna Sekcja Dwu-kolumnowa: Wykres Przestrzeni Samogłoskowej Canvas + Sterowanie
  const middleRow = el('div', undefined, 'display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;');

  // 3a. Wykres Przestrzeni Samogłoskowej F1 vs F2 (Canvas 2D)
  const canvasCard = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px;');
  const canvasHeader = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;');
  canvasHeader.appendChild(el('span', isEn ? 'Formant Vowel Space (F1 vs F2)' : 'Przestrzeń Samogłoskowa (F1 vs F2)', 'font-size:13px;font-weight:700;color:#e2e8f0;'));
  const liveDotLabel = el('span', '● Aktywny rezonans', 'font-size:11px;color:#38bdf8;font-weight:600;');
  canvasHeader.appendChild(liveDotLabel);

  const canvas = document.createElement('canvas');
  canvas.width = 340;
  canvas.height = 200;
  canvas.style.cssText = 'width:100%;height:180px;background:#090d16;border-radius:8px;border:1px solid #1e293b;';
  canvasCard.append(canvasHeader, canvas);

  // 3b. Panel Kontroli Laboratoryjnej i Ręcznego Treningu Fonemów
  const labControlCard = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:12px;');
  labControlCard.appendChild(el('span', isEn ? 'Manual Training & Phoneme Modulation' : 'Laboratorium & Wzmacnianie Fonemów', 'font-size:13px;font-weight:700;color:#fbbf24;'));

  const selectRow = el('div', undefined, 'display:flex;gap:8px;align-items:center;');
  const phonemeSelect = document.createElement('select');
  phonemeSelect.id = 'neuro-voice-select-phoneme';
  phonemeSelect.style.cssText = 'flex:1;padding:8px 10px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid #475569;font-weight:600;font-size:13px;';
  
  const playBtn = el('button', '▶ Odsłuchaj fonem', 'padding:8px 14px;border-radius:8px;border:none;background:#0284c7;color:#fff;font-weight:700;cursor:pointer;font-size:12.5px;min-height:38px;');
  selectRow.append(phonemeSelect, playBtn);

  const boostRow = el('div', undefined, 'display:flex;gap:8px;align-items:center;');
  const boostBtn = el('button', '⚡ Wzmocnij opanowanie (+10%)', 'flex:1;padding:8px 14px;border-radius:8px;border:1px solid #10b981;background:rgba(16,185,129,0.18);color:#6ee7b7;font-weight:700;cursor:pointer;font-size:12.5px;min-height:38px;');
  boostRow.appendChild(boostBtn);

  const testPhraseRow = el('div', undefined, 'display:flex;gap:8px;align-items:center;');
  const phraseInput = document.createElement('input');
  phraseInput.type = 'text';
  phraseInput.value = 'Mruczę i wiruję w kosmosie.';
  phraseInput.placeholder = 'Wpisz polską frazę do testu...';
  phraseInput.style.cssText = 'flex:1;padding:8px 10px;border-radius:8px;background:#1e293b;color:#f8fafc;border:1px solid #475569;font-size:13px;';
  const speakPhraseBtn = el('button', '🗣 Mów frazę', 'padding:8px 12px;border-radius:8px;border:none;background:#6366f1;color:#fff;font-weight:700;cursor:pointer;font-size:12.5px;min-height:38px;');
  testPhraseRow.append(phraseInput, speakPhraseBtn);

  const actionButtonsRow = el('div', undefined, 'display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:auto;');
  const exportBtn = el('button', '💾 Eksportuj profil JSON', 'padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:11.5px;cursor:pointer;');
  const importBtn = el('button', '📂 Importuj profil', 'padding:6px 10px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#cbd5e1;font-size:11.5px;cursor:pointer;');
  const resetBtn = el('button', '↺ Reset fabryczny', 'padding:6px 10px;border-radius:6px;border:1px solid #7f1d1d;background:rgba(127,29,29,0.3);color:#fca5a5;font-size:11.5px;cursor:pointer;');
  actionButtonsRow.append(exportBtn, importBtn, resetBtn);

  labControlCard.append(selectRow, boostRow, testPhraseRow, actionButtonsRow);
  middleRow.append(canvasCard, labControlCard);
  mainWrap.appendChild(middleRow);

  // 4. Matryca 38 Fonemów Polskich z Wagami i Postępem Opanowania
  const matrixSection = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:16px;display:flex;flex-direction:column;gap:12px;');
  const matrixHeader = el('div', undefined, 'display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;');
  matrixHeader.appendChild(el('h4', isEn ? 'Polish Phoneme Mastery Matrix (38 Phonemes)' : 'Matryca Opanowania Fonemów Polskich (38 fonemów)', 'margin:0;font-size:14px;color:#38bdf8;font-weight:700;'));
  
  const filterRow = el('div', undefined, 'display:flex;gap:6px;flex-wrap:wrap;');
  const stages = [
    { id: 'all', label: 'Wszystkie' },
    { id: '1', label: 'I: Samogłoski' },
    { id: '2', label: 'II: Zwarte & Półsam.' },
    { id: '3', label: 'III: Sybilanty' },
    { id: '4', label: 'IV: Szeleszczące' },
    { id: '5', label: 'V: Zbitki & Afrykaty' }
  ];
  let activeStageFilter = 'all';

  const gridContainer = el('div', undefined, 'display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px;max-height:280px;overflow-y:auto;padding-right:4px;');

  const renderGrid = () => {
    gridContainer.replaceChildren();
    const list = neuroVoiceTelemetry.getPhonemeMatrix();
    const filtered = activeStageFilter === 'all'
      ? list
      : list.filter((p) => String(p.stage) === activeStageFilter);

    for (const ph of filtered) {
      const tile = el('div', undefined, `padding:8px 6px;border-radius:8px;border:1px solid ${ph.recentActive ? '#38bdf8' : '#334155'};background:${ph.recentActive ? 'rgba(56,189,248,0.22)' : '#1e293b'};display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;transition:all 0.2s ease;`);
      tile.title = `Fonem [${ph.symbol}] /${ph.ipa}/ · Opanowanie: ${Math.round(ph.mastery * 100)}% · Powtórzeń: ${ph.practiceHits}`;

      const sym = el('span', ph.symbol, 'font-size:15px;font-weight:700;color:#f8fafc;');
      const ipa = el('span', `/${ph.ipa}/`, 'font-size:10px;color:#94a3b8;font-family:monospace;');
      
      const barTrack = el('div', undefined, 'width:100%;height:4px;background:#090d16;border-radius:2px;overflow:hidden;margin-top:2px;');
      const barFill = el('div', undefined, `width:${Math.round(ph.mastery * 100)}%;height:100%;background:${ph.mastery > 0.75 ? '#10b981' : ph.mastery > 0.4 ? '#38bdf8' : '#f59e0b'};border-radius:2px;`);
      barTrack.appendChild(barFill);

      const pct = el('span', `${Math.round(ph.mastery * 100)}%`, 'font-size:9.5px;color:#cbd5e1;font-weight:600;');

      tile.append(sym, ipa, barTrack, pct);
      tile.addEventListener('click', () => {
        phonemeSelect.value = ph.symbol;
        neuroVoiceTelemetry.playPhonemePreview(ph.symbol);
      });
      gridContainer.appendChild(tile);
    }
  };

  for (const st of stages) {
    const btn = el('button', st.label, 'padding:4px 8px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#cbd5e1;font-size:11px;cursor:pointer;');
    btn.addEventListener('click', () => {
      activeStageFilter = st.id;
      for (const c of filterRow.children) {
        c.style.background = '#1e293b';
        c.style.borderColor = '#334155';
        c.style.color = '#cbd5e1';
      }
      btn.style.background = '#0284c7';
      btn.style.borderColor = '#38bdf8';
      btn.style.color = '#fff';
      renderGrid();
    });
    filterRow.appendChild(btn);
  }
  if (filterRow.children[0]) {
    filterRow.children[0].style.background = '#0284c7';
    filterRow.children[0].style.borderColor = '#38bdf8';
    filterRow.children[0].style.color = '#fff';
  }

  matrixHeader.appendChild(filterRow);
  matrixSection.append(matrixHeader, gridContainer);
  mainWrap.appendChild(matrixSection);

  // 5. Dziennik Korelacji Bodźców Symulacji z Wywołaną Mową
  const logSection = el('div', undefined, 'background:#0f172a;border:1px solid #1e293b;border-radius:12px;padding:14px;display:flex;flex-direction:column;gap:8px;');
  logSection.appendChild(el('h4', isEn ? 'Simulation Physics Stimulus-to-Speech Correlation' : 'Korelacja Bodźców Symulacji Fizycznej z Głosem', 'margin:0;font-size:13px;color:#38bdf8;font-weight:700;'));
  
  const logContainer = el('div', undefined, 'max-height:160px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;font-family:monospace;font-size:11.5px;');
  logSection.appendChild(logContainer);
  mainWrap.appendChild(logSection);

  // Wypełnij opcje w selektorze fonemów
  const allPhonemes = neuroVoiceTelemetry.getPhonemeMatrix();
  for (const p of allPhonemes) {
    const opt = document.createElement('option');
    opt.value = p.symbol;
    opt.textContent = `[${p.symbol}] /${p.ipa}/ — ${p.type} (Poziom ${p.stage})`;
    phonemeSelect.appendChild(opt);
  }

  // Interakcje przycisków
  playBtn.addEventListener('click', () => {
    neuroVoiceTelemetry.playPhonemePreview(phonemeSelect.value);
  });
  boostBtn.addEventListener('click', () => {
    neuroVoiceTelemetry.boostPhoneme(phonemeSelect.value, 0.10);
  });
  speakPhraseBtn.addEventListener('click', () => {
    const text = phraseInput.value.trim();
    if (!text) return;
    if (polishNeuroSynth && polishNeuroSynth.speakPolishFormants) {
      polishNeuroSynth.speakPolishFormants(text, { pitch: 1.25, rate: 1.05 });
    }
    neuroVoiceTelemetry.recordPhysicsStimulus('speech', { velocity: 1.2 });
  });

  exportBtn.addEventListener('click', () => {
    const json = neuroVoiceTelemetry.exportProfileJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ekotone_neuro_voice_profile_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  importBtn.addEventListener('click', () => {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = '.json,application/json';
    inp.addEventListener('change', async (e) => {
      const file = e.target?.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = neuroVoiceTelemetry.importProfileJson(text);
      if (res.success) {
        alert(isEn ? 'Neuro-voice profile imported successfully!' : 'Pomyślnie zaimportowano profil neurogłosu!');
      } else {
        alert(`${isEn ? 'Import error' : 'Błąd importu'}: ${res.error}`);
      }
    });
    inp.click();
  });

  resetBtn.addEventListener('click', () => {
    if (confirm(isEn ? 'Reset neuro-voice learning progress to factory defaults?' : 'Zresetować postępy nauki neurogłosu do stanu fabrycznego?')) {
      neuroVoiceTelemetry.resetToFactory();
    }
  });

  // Odrysowywanie wykresu samogłoskowego F1 vs F2 na Canvas
  const drawVowelSpace = (activeF1, activeF2, activeSym) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Siatka tła
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 50) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 30; y < h; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Oś F1 (pozioma: 200..900 Hz) i F2 (pionowa odwrócona: 600..2600 Hz)
    const mapX = (f1) => Math.max(20, Math.min(w - 20, 20 + ((f1 - 200) / 750) * (w - 40)));
    const mapY = (f2) => Math.max(20, Math.min(h - 20, (h - 20) - ((f2 - 600) / 2100) * (h - 40)));

    // Punkty referencyjne polskich samogłosek kardynalnych
    const vowelsRef = [
      { s: 'a', f1: 760, f2: 1280 },
      { s: 'e', f1: 560, f2: 1840 },
      { s: 'i', f1: 290, f2: 2320 },
      { s: 'y', f1: 380, f2: 1780 },
      { s: 'o', f1: 540, f2: 940 },
      { s: 'u', f1: 315, f2: 760 }
    ];

    ctx.fillStyle = '#64748b';
    ctx.font = '11px sans-serif';
    for (const v of vowelsRef) {
      const vx = mapX(v.f1);
      const vy = mapY(v.f2);
      ctx.beginPath();
      ctx.arc(vx, vy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(`/${v.s}/`, vx + 6, vy + 4);
    }

    // Bieżący punkt pobudzenia
    if (activeF1 && activeF2) {
      const curX = mapX(activeF1);
      const curY = mapY(activeF2);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(curX, curY, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(56,189,248,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(curX, curY, 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(`[${activeSym}]`, curX + 10, curY - 6);
    }
  };

  // Reaktywna subskrypcja telemetrii
  const unsubscribe = neuroVoiceTelemetry.subscribe((data) => {
    cardF0.value.textContent = `${data.activeF0} Hz`;
    cardFormants.value.textContent = `F1: ${data.activeF1} · F2: ${data.activeF2}`;
    cardPhoneme.value.textContent = `[${data.activePhoneme}] (${data.activeCategory})`;
    cardStimulus.value.textContent = `${data.stats.lastStimulusType} (vel ${data.stimulusIntensity})`;

    masteryBadge.textContent = isEn ? `Mastery: ${data.overallMastery}%` : `Średnie opanowanie: ${data.overallMastery}%`;
    const vState = ekotoneVoiceModule
      ? (typeof ekotoneVoiceModule.getSnapshot === 'function' ? ekotoneVoiceModule.getSnapshot() : (ekotoneVoiceModule.state || { level: 1, xp: 0 }))
      : { level: 1, xp: 0 };
    xpBadge.textContent = isEn ? `Speech Lvl ${vState.level} (${vState.xp} XP)` : `Poziom mowy ${vState.level} (${vState.xp} XP)`;

    renderGrid();
    drawVowelSpace(data.activeF1, data.activeF2, data.activePhoneme);

    // Odśwież log bodźców
    logContainer.replaceChildren();
    const logs = neuroVoiceTelemetry.getStimulusLog();
    if (logs.length === 0) {
      logContainer.appendChild(el('div', isEn ? 'No physical interactions recorded yet. Pet creature or jump!' : 'Brak zarejestrowanych bodźców. Pogłaszcz stworka lub wykonaj salto!', 'color:#64748b;font-style:italic;'));
    } else {
      for (const entry of logs.slice(0, 10)) {
        const item = el('div', undefined, 'padding:4px 8px;border-radius:4px;background:#1e293b;border-left:3px solid #38bdf8;display:flex;justify-content:space-between;gap:8px;');
        const left = el('span', `${entry.timeFormatted} [${entry.stimulusType}] ➔ ${entry.utterance}`, 'color:#cbd5e1;');
        const right = el('span', `+${entry.xpAward} XP (F0=${entry.f0}Hz)`, 'color:#fde68a;font-weight:600;');
        item.append(left, right);
        logContainer.appendChild(item);
      }
    }
  });

  host.appendChild(mainWrap);
  return () => {
    unsubscribe();
  };
}

function createMetricCard(title, initialValue, accentColor) {
  const container = el('div', undefined, `background:#0f172a;border:1px solid #1e293b;border-top:3px solid ${accentColor};border-radius:10px;padding:10px;display:flex;flex-direction:column;gap:4px;`);
  const tNode = el('span', title, 'font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.04em;');
  const vNode = el('span', initialValue, 'font-size:14px;font-weight:700;color:#f8fafc;');
  container.append(tNode, vNode);
  return { container, title: tNode, value: vNode };
}

/**
 * Otwiera pełne okno modalne monitora fundamentu neurogłosu z zakładkami
 * „Matryca Fonemów” oraz „Synapsy Fizyki”.
 * @param {'foundation' | 'synapses'} [initialTab='foundation']
 */
export function openNeuroVoiceMonitorModal(initialTab = 'foundation') {
  const targetTab = initialTab === 'synapses' ? 'synapses' : 'foundation';

  if (modalOverlay) {
    modalOverlay.hidden = false;
    if (typeof modalOverlay._switchTab === 'function') {
      modalOverlay._switchTab(targetTab);
    }
    modalOverlay.focus();
    return;
  }

  const isEn = getLang() === 'en';
  modalOverlay = document.createElement('div');
  modalOverlay.id = 'ekotone-neuro-voice-modal';
  modalOverlay.setAttribute('role', 'dialog');
  modalOverlay.setAttribute('aria-modal', 'true');
  modalOverlay.tabIndex = -1;
  modalOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.85);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);z-index:945;display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;';

  const card = document.createElement('div');
  card.style.cssText = 'width:100%;max-width:920px;background:#090d16;border:1px solid #334155;border-radius:18px;box-shadow:0 24px 60px rgba(0,0,0,0.7);display:flex;flex-direction:column;max-height:92vh;overflow:hidden;';

  // Belka tytułowa okna modalnego
  const titleBar = el('div', undefined, 'padding:14px 18px;border-bottom:1px solid #1e293b;display:flex;justify-content:space-between;align-items:center;gap:10px;background:#0f172a;flex-wrap:wrap;');
  titleBar.appendChild(el('span', '🧠 EKOTONE NEURO-VOICE FOUNDATION', 'font-size:14px;font-weight:700;letter-spacing:0.06em;color:#38bdf8;'));

  const rightBtns = el('div', undefined, 'display:flex;gap:8px;align-items:center;');

  const miniHudBtn = el('button', '📌 Mini-HUD', 'padding:6px 12px;border-radius:8px;border:1px solid #38bdf8;background:rgba(56,189,248,0.15);color:#7dd3fc;font-weight:600;font-size:12px;cursor:pointer;min-height:36px;');
  miniHudBtn.addEventListener('click', () => {
    closeNeuroVoiceMonitorModal();
    toggleNeuroVoiceCompactHUD(true);
  });

  const closeBtn = el('button', '✕', 'padding:6px 12px;border-radius:8px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-weight:700;font-size:14px;cursor:pointer;min-height:36px;');
  closeBtn.setAttribute('aria-label', isEn ? 'Close modal' : 'Zamknij okno');
  closeBtn.addEventListener('click', () => closeNeuroVoiceMonitorModal());

  rightBtns.append(miniHudBtn, closeBtn);
  titleBar.appendChild(rightBtns);
  card.appendChild(titleBar);

  // Pasek zakładek: Matryca Fonemów | Synapsy Fizyki
  const tabBar = el('div', undefined, 'display:flex;gap:6px;padding:10px 18px 0 18px;background:#0f172a;border-bottom:1px solid #1e293b;flex-wrap:wrap;');
  tabBar.setAttribute('role', 'tablist');

  const tabFoundationBtn = el('button', isEn ? '🧠 Phoneme Matrix' : '🧠 Matryca Fonemów', 'padding:8px 14px;min-height:40px;border:1px solid #334155;border-bottom:none;border-radius:10px 10px 0 0;background:#1e293b;color:#cbd5e1;font-size:12.5px;font-weight:700;cursor:pointer;');
  tabFoundationBtn.id = 'nv-tab-foundation';
  tabFoundationBtn.setAttribute('role', 'tab');

  const tabSynapsesBtn = el('button', isEn ? '⚡ Physics Synapses' : '⚡ Synapsy Fizyki', 'padding:8px 14px;min-height:40px;border:1px solid #334155;border-bottom:none;border-radius:10px 10px 0 0;background:#1e293b;color:#cbd5e1;font-size:12.5px;font-weight:700;cursor:pointer;');
  tabSynapsesBtn.id = 'nv-tab-synapses';
  tabSynapsesBtn.setAttribute('role', 'tab');

  tabBar.append(tabFoundationBtn, tabSynapsesBtn);
  card.appendChild(tabBar);

  const bodyArea = el('div', undefined, 'padding:18px;overflow-y:auto;flex:1;');
  card.appendChild(bodyArea);
  modalOverlay.appendChild(card);
  document.body.appendChild(modalOverlay);

  let activeModalTab = targetTab;
  let cleanupView = null;

  const paintTabBtn = (btn, active) => {
    btn.style.background = active ? '#090d16' : '#1e293b';
    btn.style.borderColor = active ? '#38bdf8' : '#334155';
    btn.style.color = active ? '#38bdf8' : '#cbd5e1';
    btn.setAttribute('aria-selected', String(active));
  };

  const switchTab = (nextTab) => {
    activeModalTab = nextTab === 'synapses' ? 'synapses' : 'foundation';
    if (cleanupView) {
      cleanupView();
      cleanupView = null;
    }
    paintTabBtn(tabFoundationBtn, activeModalTab === 'foundation');
    paintTabBtn(tabSynapsesBtn, activeModalTab === 'synapses');

    if (activeModalTab === 'synapses') {
      cleanupView = renderSynapticPhysicsView(bodyArea, {
        embedded: true,
        onGravityChange: neuroVoiceHooks.onGravityChange
      });
    } else {
      cleanupView = renderNeuroVoiceView(bodyArea);
    }
  };

  tabFoundationBtn.addEventListener('click', () => switchTab('foundation'));
  tabSynapsesBtn.addEventListener('click', () => switchTab('synapses'));
  switchTab(targetTab);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      closeNeuroVoiceMonitorModal();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  modalOverlay._switchTab = switchTab;
  modalOverlay._cleanup = () => {
    if (cleanupView) {
      cleanupView();
      cleanupView = null;
    }
    window.removeEventListener('keydown', onKeyDown);
  };
  modalOverlay.focus();
}

export function closeNeuroVoiceMonitorModal() {
  if (modalOverlay) {
    if (modalOverlay._cleanup) modalOverlay._cleanup();
    modalOverlay.remove();
    modalOverlay = null;
  }
}

/**
 * Przełącza lub ustawia pływający mini-HUD na ekranie symulacji 3D.
 * @param {boolean} [forceState]
 */
export function toggleNeuroVoiceCompactHUD(forceState) {
  if (compactHudElement) {
    if (forceState === true) return; // już włączony
    compactHudElement.remove();
    compactHudElement = null;
    return;
  }
  if (forceState === false) return;

  compactHudElement = document.createElement('aside');
  compactHudElement.id = 'ekotone-neuro-voice-compact-hud';
  compactHudElement.className = 'neuro-voice-compact-hud';
  compactHudElement.style.cssText = 'position:fixed;bottom:84px;left:14px;z-index:936;background:rgba(9,13,22,0.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid #334155;border-radius:12px;padding:10px 14px;box-shadow:0 12px 32px rgba(0,0,0,0.6);display:flex;align-items:center;gap:12px;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;cursor:pointer;';
  compactHudElement.title = 'Kliknij, aby otworzyć pełne Laboratorium Neurogłosu';

  const iconPhoneme = el('div', '🧠', 'font-size:20px;');
  const textInfo = el('div', undefined, 'display:flex;flex-direction:column;gap:2px;');
  const l1 = el('div', 'Neurogłos: [·]', 'font-size:12px;font-weight:700;color:#38bdf8;');
  const l2 = el('div', 'F0: 210Hz · Opanowanie: 0%', 'font-size:10.5px;color:#94a3b8;');
  textInfo.append(l1, l2);

  const expandBtn = el('button', '⤢', 'padding:4px 8px;border-radius:6px;border:1px solid #475569;background:#1e293b;color:#e2e8f0;font-size:12px;cursor:pointer;');
  expandBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleNeuroVoiceCompactHUD(false);
    openNeuroVoiceMonitorModal();
  });

  const closeHudBtn = el('button', '✕', 'padding:4px 8px;border-radius:6px;border:none;background:transparent;color:#94a3b8;font-size:12px;cursor:pointer;');
  closeHudBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleNeuroVoiceCompactHUD(false);
  });

  compactHudElement.append(iconPhoneme, textInfo, expandBtn, closeHudBtn);
  compactHudElement.addEventListener('click', () => {
    toggleNeuroVoiceCompactHUD(false);
    openNeuroVoiceMonitorModal();
  });

  document.body.appendChild(compactHudElement);

  const unsub = neuroVoiceTelemetry.subscribe((data) => {
    if (!compactHudElement) return;
    l1.textContent = `Neurogłos: [${data.activePhoneme}]`;
    l2.textContent = `F0: ${data.activeF0}Hz · Opanowanie: ${data.overallMastery}%`;
  });

  compactHudElement._cleanup = unsub;
}
