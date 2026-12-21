// @ts-nocheck -- TODO: migrate to strict checkJs
// Inspektor Bezpieczeństwa Ekotone: Ciągły Łańcuch Podpisów + Szyfrowany Znak Wodny w Pionie Kodu
// ===================================================================================================

import { sovereignSignatureChain, computeSha256Hex } from './sovereignSignatureChain.js';
import { integrityCard } from './integrityCard.js';
import { ownerEnclave } from './ownerEnclave.js';
import { MIT_LICENSE_TEXT, getMitLicenseSha256 } from './mitLicenseData.js';
import { renderHeroCryptoSeal } from './cryptographicSealWidget.js';
import { superConsciousnessKernel } from '../ai/superConsciousnessKernel.js';
import { fileOrderAgent } from './fileOrderAgent.js';

let modalOverlay = null;
let chainUnsubscribe = null;
let kernelUnsubscribe = null;
let fileAgentUnsubscribe = null;
let currentSampleTarget = 'win11-ps1-zeroinstall';

function esc(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTime(ts) {
  try {
    return new Date(ts).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '--:--:--';
  }
}

async function buildVerticalMatrixHtml(target) {
  const wmBlock = await sovereignSignatureChain.embedVerticalWatermarkBlock({
    commentPrefix: '//',
    target
  });
  const verified = await sovereignSignatureChain.extractAndVerifyVerticalWatermark(wmBlock.verticalBlockText);
  const lines = wmBlock.verticalBlockText.split('\n');
  const col = wmBlock.colIndex;

  const renderedLines = lines.slice(0, 18).map((line, idx) => {
    const before = esc(line.slice(0, col));
    const ch = esc(line.charAt(col));
    const after = esc(line.slice(col + 1));
    return `<div class="sec-wm-line font-mono"><span class="sec-wm-ln">${String(idx + 1).padStart(2, '0')}</span><span>${before}</span><mark class="sec-wm-col-char" title="Kolumna pionowa #${col}">${ch}</mark><span>${after}</span></div>`;
  }).join('');

  return {
    wmBlock,
    verified,
    renderedLines,
    remainingCount: Math.max(0, lines.length - 18)
  };
}

async function renderSecurityInspectorContent() {
  if (!modalOverlay) return;
  const body = modalOverlay.querySelector('#sec-inspector-body');
  if (!body) return;

  const snap = sovereignSignatureChain.getSnapshot();
  const shard = integrityCard.getShardStatus();
  const matrix = await buildVerticalMatrixHtml(currentSampleTarget);

  const blocksHtml = (snap.recentBlocks || []).slice(0, 16).map(b => `
    <div class="sec-chain-row font-mono tabular-nums">
      <div class="sec-chain-top">
        <span class="sec-chain-seq">#${String(b.seq).padStart(3, '0')} · ${esc(b.kind)}</span>
        <span class="sec-chain-time">${formatTime(b.timestamp)}</span>
      </div>
      <div class="sec-chain-label">${esc(b.label)}</div>
      <div class="sec-chain-hashes">
        <span>PREV: ${esc((b.prevHash || '').slice(0, 14))}…</span>
        <span aria-hidden="true">→</span>
        <span>HASH: <strong>${esc((b.blockHash || '').slice(0, 16))}…</strong></span>
        ${b.coShortSignature ? `<span aria-hidden="true">·</span><span>CO-SIG P-384: <strong>${esc(b.coShortSignature)}</strong></span>` : ''}
        <span aria-hidden="true">·</span>
        <span>${esc(b.algorithm)}</span>
      </div>
    </div>
  `).join('');

  const kSnap = superConsciousnessKernel.getSnapshot();
  const kM = kSnap.metrics;
  const compactJson = kM.lastCompressedState
    ? JSON.stringify(kM.lastCompressedState, null, 2)
    : JSON.stringify({ taskId: 'T-IDLE', goal: 'Oczekiwanie na zadanie', riskLevel: 'low', allowedActions: ['query_local_knowledge', 'update_3d_animation'] }, null, 2);

  const approvalsHtml = kSnap.pendingApprovals.length > 0
    ? kSnap.pendingApprovals.map(apr => `
      <div class="sec-approval-row font-mono">
        <div class="sec-approval-head">
          <span>${esc(apr.action)} · <strong>${esc(apr.status.toUpperCase())}</strong></span>
          <span>${formatTime(apr.createdAt)}</span>
        </div>
        <div class="sec-approval-goal">${esc(apr.goal)}</div>
        ${apr.status === 'pending' ? `
          <div class="sec-approval-btns">
            <button type="button" class="sec-btn primary whitespace-nowrap shrink-0" data-apr-approve="${esc(apr.id)}">Zatwierdź</button>
            <button type="button" class="sec-btn warn whitespace-nowrap shrink-0" data-apr-reject="${esc(apr.id)}">Odrzuć</button>
          </div>
        ` : ''}
      </div>
    `).join('')
    : '<div class="text-xs text-slate-400">Brak oczekujących operacji wysokiego ryzyka.</div>';

  const provenanceRows = (kSnap.provenanceRegistry || []).map(item => `
    <tr>
      <td>${esc(item.name)}</td>
      <td>${item.hasMLModel ? 'Tak' : 'Nie (Kod)'}</td>
      <td>${item.usesExternalModel ? 'Opcjonalnie API' : 'Nie (Lokalny)'}</td>
      <td>${item.independentlyVerifiable ? 'Tak' : 'Wymaga weryfikatora'}</td>
      <td>${esc(item.worldActionScope)}</td>
    </tr>
  `).join('');

  body.innerHTML = `
    <div id="sec-seal-hero-mount"></div>
    <div class="sec-kpi-grid font-mono tabular-nums">
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">BLOKI ŁAŃCUCHA ZMIAN</span>
        <strong class="sec-kpi-v">${snap.totalBlocks}</strong>
        <span class="sec-kpi-sub">Edycja: ekotone-open-demo</span>
      </div>
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">SHARD HMAC ZNAK</span>
        <strong class="sec-kpi-v">${shard.chainIndex}</strong>
        <span class="sec-kpi-sub">${esc(shard.statusLabel)}</span>
      </div>
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">PION KODU (ZWM2)</span>
        <strong class="sec-kpi-v">EPOKA #${matrix.wmBlock.epoch}</strong>
        <span class="sec-kpi-sub">Kolumna #${matrix.wmBlock.colIndex} · ${matrix.wmBlock.lineCount} linii</span>
      </div>
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">SEJF PAMIĘCI EKOTONE</span>
        <strong class="sec-kpi-v">${snap.lockdownEnabled ? 'ZABLOKOWANY' : 'AKTYWNY'}</strong>
        <span class="sec-kpi-sub">${esc(snap.algorithm)}</span>
      </div>
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">DRUGI PODPIS + LICENCJA KOMERCYJNA</span>
        <strong class="sec-kpi-v">${esc(snap.headCoSignature || 'P-384 + PROPRIETARY')}</strong>
        <span class="sec-kpi-sub">NOTICE SHA-256: ${esc((snap.mitLicenseSha256 || '').slice(0, 14))}…</span>
      </div>
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">EFFICIENCY / VALUE-PER-TOKEN</span>
        <strong class="sec-kpi-v">${kM.lastEfficiencyPct == null ? 'brak pomiaru' : `${kM.lastEfficiencyPct}%`} · J=${kM.lastUtilityJ == null ? '—' : kM.lastUtilityJ}</strong>
        <span class="sec-kpi-sub">Oszczędność ${kM.lastTokenSavingsPct == null ? 'brak pomiaru' : `${kM.lastTokenSavingsPct}%`} · Cache: ${kM.cacheHits}</span>
      </div>
      <div class="sec-kpi-card">
        <span class="sec-kpi-k">NADZÓR CZŁOWIEKA &amp; RDZEŃ</span>
        <strong class="sec-kpi-v">${kSnap.emergencyHalt ? 'STOP AWARYJNY' : (kSnap.standaloneLocalOnly ? 'RDZEŃ LOKALNY' : 'HYBRYDA CHRONIONA')}</strong>
        <span class="sec-kpi-sub">Blokady rdzenia: ${kM.blockedCoreAttempts} · Tryb: ${esc(kSnap.verbosity)}</span>
      </div>
    </div>

    <div class="sec-actions-toolbar">
      <button type="button" class="sec-btn primary whitespace-nowrap shrink-0" id="sec-btn-verify-all">Zweryfikuj Łańcuch i Pion Kodu</button>
      <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-btn-sign-now">Podpisz Bieżący Stan Teraz</button>
      <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-btn-download-mit">Pobierz MIT + Podwójny Podpis</button>
      <button type="button" class="sec-btn whitespace-nowrap shrink-0 ${snap.lockdownEnabled ? 'warn' : ''}" id="sec-btn-toggle-lock">
        ${snap.lockdownEnabled ? 'Odblokuj Sejf Pamięci' : 'Zablokuj Sejf (Lockdown)'}
      </button>
      <button type="button" class="sec-btn whitespace-nowrap shrink-0 ${kSnap.standaloneLocalOnly ? 'primary' : ''}" id="sec-btn-toggle-local-core">
        ${kSnap.standaloneLocalOnly ? 'Rdzeń Lokalny: WŁ (0 Zewn. AI)' : 'Przełącz na Rdzeń Lokalny'}
      </button>
      <button type="button" class="sec-btn whitespace-nowrap shrink-0 ${kSnap.emergencyHalt ? 'warn' : ''}" id="sec-btn-toggle-halt">
        ${kSnap.emergencyHalt ? 'Wznów Nadzór Człowieka' : 'Stop Rdzenia (Fail-Closed)'}
      </button>
      <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-btn-cycle-verbosity">
        Zwięzłość: ${esc(kSnap.verbosity)}
      </button>
      <span class="sec-verify-result font-mono" id="sec-verify-result">Stan kryptograficzny (P-256 + P-384 + MIT) gotowy do audytu.</span>
    </div>

    <div class="sec-split-grid">
      <section class="sec-panel">
        <div class="sec-panel-head">
          <h4>Szyfrowany Znak Wodny w Pionie Kodu</h4>
          <select id="sec-wm-target-select" class="sec-select font-mono" aria-label="Wybierz warstwę znaku wodnego">
            <option value="win11-ps1-zeroinstall" ${currentSampleTarget === 'win11-ps1-zeroinstall' ? 'selected' : ''}>Win11 PowerShell (.ps1)</option>
            <option value="win11-cmd-wrapper" ${currentSampleTarget === 'win11-cmd-wrapper' ? 'selected' : ''}>Win11 Launcher (.cmd)</option>
            <option value="win11-ekobyt-capsule" ${currentSampleTarget === 'win11-ekobyt-capsule' ? 'selected' : ''}>Kapsuła Bytu (.html)</option>
            <option value="ekotone-runtime" ${currentSampleTarget === 'ekotone-runtime' ? 'selected' : ''}>Silnik Żywy (JS Core)</option>
          </select>
        </div>
        <p class="sec-panel-desc">Podświetlona kolumna pionowa czytana z góry na dół tworzy zaszyfrowany szyfrogram właściciela sprzężony z podpisem epoki:</p>
        <div class="sec-wm-matrix">
          ${matrix.renderedLines}
          ${matrix.remainingCount > 0 ? `<div class="sec-wm-more font-mono">… +${matrix.remainingCount} zaszyfrowanych wierszy kolumny</div>` : ''}
        </div>
        <div class="sec-wm-decoded font-mono">
          <div><strong>Odczyt pionowy:</strong> ${esc(matrix.verified.reconstructed)}</div>
          <div><strong>Status weryfikacji:</strong> <span class="${matrix.verified.valid ? 'text-emerald-300' : 'text-rose-300'}">${esc(matrix.verified.reason)}</span></div>
          <div><strong>Odszyfrowany ładunek:</strong> ${esc(matrix.verified.decodedJson || '-')}</div>
        </div>
      </section>

      <section class="sec-panel">
        <div class="sec-panel-head">
          <h4>Ciągły Łańcuch Podpisów (Co Zmiana / Co Wdrożenie)</h4>
          <span class="font-mono text-xs text-slate-400">SHA-256 + ECDSA P-256</span>
        </div>
        <div class="sec-chain-list">
          ${blocksHtml || '<div class="text-xs text-slate-400">Brak zapisanych bloków.</div>'}
        </div>
      </section>

      <section class="sec-panel">
        <div class="sec-panel-head">
          <h4>Stan Skompresowany &amp; Kolejka Zgód Człowieka</h4>
          <span class="font-mono text-xs text-slate-400">propozycja ≠ wdrożenie</span>
        </div>
        <pre class="sec-compact-json font-mono">${esc(compactJson)}</pre>
        <div class="sec-approvals-list">${approvalsHtml}</div>
      </section>

      <section class="sec-panel">
        <div class="sec-panel-head">
          <h4>Rejestr Pochodzenia Komponentów</h4>
          <span class="font-mono text-xs text-slate-400">Budżet: ${kSnap.budget.maxInputTokens}/${kSnap.budget.maxOutputTokens} tok · max ${kSnap.budget.maxToolCalls} narzędzi</span>
        </div>
        <div class="sec-prov-table-wrap">
          <table class="sec-prov-table font-mono">
            <thead>
              <tr>
                <th>Moduł</th>
                <th>Model ML</th>
                <th>Zewn. AI</th>
                <th>Weryfikacja</th>
                <th>Uprawnienia</th>
              </tr>
            </thead>
            <tbody>${provenanceRows}</tbody>
          </table>
        </div>
      </section>

      <section class="sec-panel sec-panel-wide" id="sec-file-order-agent-panel">
        ${(() => {
          const fSnap = fileOrderAgent.getSnapshot();
          const plan = fSnap.lastPlan;
          const items = plan?.items || [];
          const rowsHtml = items.slice(0, 14).map(it => `
            <tr>
              <td>${esc(it.fromPath)}</td>
              <td>${esc(it.toPath)}</td>
              <td>${esc(it.action === 'archive_duplicate' ? 'DUPLIKAT' : it.action === 'move' ? 'PRZENIEŚ' : 'OK')}</td>
              <td>${esc((it.sha256 || '').slice(0, 14))}…</td>
            </tr>
          `).join('');
          return `
            <div class="sec-panel-head">
              <h4>Agent Porządku i Integracji Plików na Komputerze (PC / Win11)</h4>
              <span class="font-mono text-xs text-slate-300 tabular-nums">${esc(fSnap.rootName)} · ${fSnap.stats.totalFiles} plików · ${fSnap.stats.duplicateCount} duplikatów</span>
            </div>
            <p class="sec-panel-desc">${esc(fSnap.statusMessage)}</p>
            <div class="sec-actions-toolbar">
              <button type="button" class="sec-btn primary whitespace-nowrap shrink-0" id="sec-fa-btn-pick">Wybierz Folder PC</button>
              <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-fa-btn-sandbox">Audyt Próbny (Sandbox)</button>
              <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-fa-btn-approve" ${plan && fSnap.approvalStatus === 'pending' ? '' : 'disabled'}>Zatwierdź Plan</button>
              <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-fa-btn-exec" ${plan && fSnap.approvalStatus === 'approved' ? '' : 'disabled'}>Wdróż Zmiany</button>
              <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-fa-btn-ps1">Pobierz Win11 .ps1 (ZWM2)</button>
              <button type="button" class="sec-btn whitespace-nowrap shrink-0" id="sec-fa-btn-rollback" ${plan ? '' : 'disabled'}>Manifest Rollback (.json)</button>
              <input type="file" id="sec-fa-webkit-input" webkitdirectory multiple class="hidden" aria-hidden="true" />
            </div>
            <div class="sec-prov-table-wrap">
              <table class="sec-prov-table font-mono tabular-nums">
                <thead>
                  <tr>
                    <th>Źródło</th>
                    <th>Cel Semantyczny</th>
                    <th>Akcja</th>
                    <th>SHA-256</th>
                  </tr>
                </thead>
                <tbody>
                  ${rowsHtml || '<tr><td colspan="4">Brak przeskanowanych plików — wybierz folder PC lub uruchom Audyt Próbny.</td></tr>'}
                </tbody>
              </table>
            </div>
          `;
        })()}
      </section>
    </div>
  `;

  body.querySelector('#sec-wm-target-select')?.addEventListener('change', (e) => {
    currentSampleTarget = e.target.value;
    renderSecurityInspectorContent();
  });

  const secSealMount = body.querySelector('#sec-seal-hero-mount');
  if (secSealMount) {
    renderHeroCryptoSeal(secSealMount, {
      compact: true,
      target: currentSampleTarget,
      showWin11Btn: false,
      onOpenInspector: null
    }).catch(() => {});
  }

  body.querySelector('#sec-btn-verify-all')?.addEventListener('click', async () => {
    const out = body.querySelector('#sec-verify-result');
    if (out) out.textContent = 'Trwa weryfikacja ciągłości SHA-256 oraz szyfrogramu pionowego…';
    const [chainRes, wmRes] = await Promise.all([
      sovereignSignatureChain.verifyFullChain(),
      sovereignSignatureChain.extractAndVerifyVerticalWatermark(matrix.wmBlock.verticalBlockText)
    ]);
    if (out) {
      out.textContent = chainRes.isValid && wmRes.valid
        ? `OK: Zweryfikowano ${chainRes.validLinks}/${chainRes.totalBlocks} bloków SHA-256 oraz kolumnę pionową #${wmRes.detectedCol}.`
        : `ALARM: Wykryto niezgodność (blok: ${chainRes.tamperedAt ?? 'brak'}, pion: ${wmRes.valid ? 'OK' : 'BŁĄD'}).`;
      out.style.color = chainRes.isValid && wmRes.valid ? '#34d399' : '#fb7185';
    }
  });

  body.querySelector('#sec-btn-sign-now')?.addEventListener('click', async () => {
    const digest = await computeSha256Hex(`MANUAL_SEAL:${Date.now()}:${ownerEnclave.ownerProfile.creatorSignature}`);
    await sovereignSignatureChain.recordSignedChange('manual_owner_seal', 'Ręczna pieczęć kryptograficzna właściciela (Dual P-256+P-384)', {
      digest,
      summary: `Podpisano migawkę (${digest.slice(0, 12)}…)`
    });
    await renderSecurityInspectorContent();
  });

  body.querySelector('#sec-btn-download-mit')?.addEventListener('click', async () => {
    const mitHash = await getMitLicenseSha256();
    const snapNow = sovereignSignatureChain.getSnapshot();
    const certContent = `${MIT_LICENSE_TEXT}
===============================================================================
DUAL CRYPTOGRAPHIC SIGNATURE CERTIFICATE (PROPRIETARY-EKOTONE-COMMERCIAL-V3)
===============================================================================
NOTICE SHA-256      : ${mitHash}
Primary Algorithm   : ${snapNow.algorithm}
Co-Sign Algorithm   : ${snapNow.coAlgorithm}
Head Block Seq      : #${snapNow.headBlock?.seq ?? 0}
Head Primary Sig    : ${snapNow.headBlock?.shortSignature || 'genesis'}
Head Co-Signature   : ${snapNow.headCoSignature || 'genesis'}
Primary Public JWK  : ${JSON.stringify(snapNow.publicKeyJwk || {})}
Co-Signer P-384 JWK : ${JSON.stringify(snapNow.coPublicKeyJwk || {})}
`;
    downloadTextFile('EKOTONE-PROPRIETARY-COMMERCIAL-CERT.txt', certContent, 'text/plain;charset=utf-8');
    const out = body.querySelector('#sec-verify-result');
    if (out) {
      out.textContent = `Pobrano certyfikat licencji komercyjnej z podwójnym podpisem P-256 + P-384 (SHA-256: ${mitHash.slice(0, 14)}…).`;
      out.style.color = '#34d399';
    }
  });

  body.querySelector('#sec-btn-toggle-lock')?.addEventListener('click', async () => {
    sovereignSignatureChain.setLockdownEnabled(!sovereignSignatureChain.lockdownEnabled);
    await renderSecurityInspectorContent();
  });

  body.querySelector('#sec-btn-toggle-local-core')?.addEventListener('click', () => {
    superConsciousnessKernel.setStandaloneLocalOnly(!superConsciousnessKernel.standaloneLocalOnly);
  });

  body.querySelector('#sec-btn-toggle-halt')?.addEventListener('click', () => {
    superConsciousnessKernel.setEmergencyHalt(!superConsciousnessKernel.emergencyHalt, 'Inspektor Bezpieczeństwa');
  });

  body.querySelector('#sec-btn-cycle-verbosity')?.addEventListener('click', () => {
    superConsciousnessKernel.cycleVerbosity();
  });

  body.querySelectorAll('[data-apr-approve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      superConsciousnessKernel.resolveApproval(btn.getAttribute('data-apr-approve'), true);
    });
  });

  body.querySelectorAll('[data-apr-reject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      superConsciousnessKernel.resolveApproval(btn.getAttribute('data-apr-reject'), false);
    });
  });

  const downloadTextFile = (filename, content, mime = 'text/plain;charset=utf-8') => {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {}
  };

  const webkitInput = body.querySelector('#sec-fa-webkit-input');
  webkitInput?.addEventListener('change', (e) => {
    if (e.target?.files?.length) {
      fileOrderAgent.scanFileList(e.target.files).catch(() => {});
    }
  });

  body.querySelector('#sec-fa-btn-pick')?.addEventListener('click', async () => {
    if (typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function') {
      const res = await fileOrderAgent.pickLocalDirectoryViaFSAPI();
      if (res && res.supported === false && webkitInput) {
        webkitInput.click();
      }
    } else if (webkitInput) {
      webkitInput.click();
    } else {
      await fileOrderAgent.runSampleAudit();
    }
  });

  body.querySelector('#sec-fa-btn-sandbox')?.addEventListener('click', () => {
    fileOrderAgent.runSampleAudit().catch(() => {});
  });

  body.querySelector('#sec-fa-btn-approve')?.addEventListener('click', () => {
    fileOrderAgent.approveCurrentPlan();
  });

  body.querySelector('#sec-fa-btn-exec')?.addEventListener('click', async () => {
    const out = body.querySelector('#sec-verify-result');
    const res = await fileOrderAgent.executeApprovedPlan();
    if (out) {
      out.textContent = res.message || res.reason || `Wykonano ${res.moved || 0} operacji.`;
      out.style.color = res.ok ? '#34d399' : '#fb7185';
    }
  });

  body.querySelector('#sec-fa-btn-ps1')?.addEventListener('click', async () => {
    const out = body.querySelector('#sec-verify-result');
    const pkg = await fileOrderAgent.generateSignedWindowsScript();
    downloadTextFile(pkg.filename, pkg.script, 'text/plain;charset=utf-8');
    if (out) {
      out.textContent = `Wygenerowano skrypt Win11 (${pkg.filename}) z pionowym szyfrogramem ZWM2 #${pkg.watermarkEpoch}.`;
      out.style.color = '#34d399';
    }
  });

  body.querySelector('#sec-fa-btn-rollback')?.addEventListener('click', () => {
    const json = fileOrderAgent.generateRollbackManifest();
    if (json) {
      downloadTextFile('ekotone_rollback_manifest.json', json, 'application/json;charset=utf-8');
    }
  });
}

export function openSecurityInspectorModal(options = {}) {
  if (modalOverlay && !options.focusFileAgent) {
    closeSecurityInspectorModal();
    return;
  }

  if (!modalOverlay) {
    modalOverlay = document.createElement('div');
    modalOverlay.id = 'ekotone-security-inspector-modal';
    modalOverlay.className = 'sec-modal-overlay';
    modalOverlay.innerHTML = `
      <div class="sec-modal-frame" role="dialog" aria-modal="true" aria-labelledby="sec-modal-title">
        <div class="sec-modal-header">
          <div>
            <h3 id="sec-modal-title">Inspektor Podpisów Ciągłych, Rdzenia Value/Tok i Pionu Kodu</h3>
            <p class="sec-modal-sub">Warstwa kryptograficzna właściciela · Nadzór człowieka · Agent Porządku Plików PC</p>
          </div>
          <button type="button" class="sec-close-btn" id="sec-modal-close" aria-label="Zamknij inspektor bezpieczeństwa">✕</button>
        </div>
        <div class="sec-modal-body" id="sec-inspector-body"></div>
      </div>
    `;

    document.body.appendChild(modalOverlay);
    modalOverlay.querySelector('#sec-modal-close')?.addEventListener('click', closeSecurityInspectorModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeSecurityInspectorModal();
    });

    chainUnsubscribe = sovereignSignatureChain.subscribe(() => {
      if (modalOverlay) renderSecurityInspectorContent();
    });
    kernelUnsubscribe = superConsciousnessKernel.subscribe(() => {
      if (modalOverlay) renderSecurityInspectorContent();
    });
    fileAgentUnsubscribe = fileOrderAgent.subscribe(() => {
      if (modalOverlay) renderSecurityInspectorContent();
    });
  }

  renderSecurityInspectorContent().then(() => {
    if (options.focusFileAgent && modalOverlay) {
      modalOverlay.querySelector('#sec-file-order-agent-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
}

export function closeSecurityInspectorModal() {
  if (chainUnsubscribe) {
    chainUnsubscribe();
    chainUnsubscribe = null;
  }
  if (kernelUnsubscribe) {
    kernelUnsubscribe();
    kernelUnsubscribe = null;
  }
  if (fileAgentUnsubscribe) {
    fileAgentUnsubscribe();
    fileAgentUnsubscribe = null;
  }
  if (modalOverlay) {
    modalOverlay.remove();
    modalOverlay = null;
  }
}
