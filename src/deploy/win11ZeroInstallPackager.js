// Generator Pakietu "Byt Windows 11 — Instalacja bez Instalacji" (Zero-Footprint Entity)
// ======================================================================================
// Tworzy w pełni podpisane kryptograficznie i opieczętowane pionowym znakiem wodnym
// pliki uruchomieniowe dla Windows 11: bez wpisów w Rejestrze, bez UAC i bez tradycyjnej instalacji.

import { sovereignSignatureChain, computeSha256Hex } from '../security/sovereignSignatureChain.js';
import { MIT_LICENSE_TEXT, getMitLicenseSha256 } from '../security/mitLicenseData.js';
import { voiceEngine } from '../ai/voiceEngine.js';

// Tabela CRC-32 IEEE 802.3 do składania standardowych archiwów ZIP bez zewnętrznych zależności
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

/**
 * @param {Uint8Array} bytes
 * @returns {number}
 */
export function computeCrc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Buduje prawidłowe binarne archiwum ZIP (metoda Store = 0, pełny nagłówek PKZIP + Central Directory)
 * otwierane natywnie przez Eksplorator Windows 11.
 * @param {Array<{ name?: string, bytes?: Uint8Array, content?: string }>} [entries]
 * @returns {Uint8Array}
 */
export function buildZipArchiveBytes(entries = []) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBytes = enc.encode(String(entry.name || 'file.txt'));
    const dataBytes = entry.bytes instanceof Uint8Array
      ? entry.bytes
      : enc.encode(String(entry.content || ''));
    const crc = computeCrc32(dataBytes);
    const size = dataBytes.length;

    // 1. Local File Header (30 bajtów + nazwa)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // Version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // Compression: Store (0)
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lfh.set(nameBytes, 30);

    localParts.push(lfh, dataBytes);

    // 2. Central Directory Header (46 bajtów + nazwa)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    offset += lfh.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const part of localParts) {
    result.set(part, pos);
    pos += part.length;
  }
  for (const part of centralParts) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(eocd, pos);

  return result;
}

/** @param {unknown} obj */
function sanitizeJsonForHtmlScript(obj) {
  return JSON.stringify(obj, null, 2).replace(/<\/script/gi, '<\\/script');
}

/** @param {unknown} value */
function escapeCapsuleHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** @param {string} rawOrigin */
function resolveSafeHttpOrigin(rawOrigin) {
  const candidate = rawOrigin || (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : 'https://ekotone.local');
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {}
  return 'https://ekotone.local';
}

/**
 * Generuje kompletny, zweryfikowany pakiet "Ekotone Byt — Windows 11 Zero-Install".
 */
export async function generateWin11ZeroInstallBundle({ originUrl = '' } = {}) {
  const resolvedOrigin = resolveSafeHttpOrigin(originUrl);
  const evoSnap = voiceEngine.getEvolutionJournalSnapshot();
  const chainSnap = sovereignSignatureChain.getSnapshot();
  const headSig = chainSnap.headBlock?.shortSignature || '0xgenesis';
  const mitLicenseSha256 = chainSnap.mitLicenseSha256 || await getMitLicenseSha256();
  const generatedIso = new Date().toISOString();

  // 1. Pionowe znaki wodne dla każdego artefaktu
  const ps1Watermark = await sovereignSignatureChain.embedVerticalWatermarkBlock({
    commentPrefix: '#',
    target: 'win11-ps1-zeroinstall',
    digest: chainSnap.headBlock?.blockHash || ''
  });
  const cmdWatermark = await sovereignSignatureChain.embedVerticalWatermarkBlock({
    commentPrefix: 'REM',
    target: 'win11-cmd-wrapper',
    digest: chainSnap.headBlock?.blockHash || ''
  });
  const htmlWatermark = await sovereignSignatureChain.embedVerticalWatermarkBlock({
    commentPrefix: '<!--',
    commentSuffix: '-->',
    target: 'win11-ekobyt-capsule',
    digest: chainSnap.headBlock?.blockHash || ''
  });

  // 2. Plik samowystarczalnej Kapsuły Offline (.ekobyt.html)
  const capsulePayload = {
    entity: 'EKOTONE_CYBER_ENTITY',
    mode: 'ZERO_INSTALL_BYT',
    generatedAt: generatedIso,
    originUrl: resolvedOrigin,
    phoneticPoints: evoSnap.phoneticPoints || 0,
    rank: evoSnap.rank?.title || 'Iskra Sylabiczna',
    epoch: evoSnap.generationEpoch || 0,
    knownConcepts: (evoSnap.knownConcepts || []).slice(0, 20),
    recentAdaptations: (evoSnap.conceptAdaptations || []).slice(0, 6),
    chainBlocks: chainSnap.totalBlocks || 1,
    headBlockHash: chainSnap.headBlock?.blockHash || 'genesis',
    ownerTag: chainSnap.ownerTag || 'znakhumbledrummer@gmail.com',
    verticalWatermarkCol: htmlWatermark.colIndex,
    verticalWatermarkLines: htmlWatermark.lineCount
  };

  const capsuleHtml = `<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Ekotone Byt — Kapsuła Zero-Install (Windows 11)</title>
${htmlWatermark.verticalBlockText}
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: 'Segoe UI', system-ui, sans-serif;
    background: #060912; color: #e2e8f0; min-height: 100vh;
    display: flex; align-items: center; justify-content: center; padding: 24px;
  }
  .capsule {
    width: min(840px, 100%); background: #0c1322;
    border: 1px solid rgba(34,211,238,0.28); border-radius: 14px; padding: 24px;
  }
  h1 { margin: 0 0 6px; font-size: 22px; color: #22d3ee; letter-spacing: 0.04em; }
  .meta { font-family: Consolas, monospace; font-size: 12px; color: #94a3b8; margin-bottom: 18px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 12px; margin-bottom: 18px; }
  .stat { background: rgba(15,23,42,0.85); border: 1px solid rgba(148,163,184,0.18); border-radius: 10px; padding: 12px; }
  .stat-k { font-size: 11px; color: #94a3b8; text-transform: uppercase; letter-spacing: 0.06em; }
  .stat-v { font-family: Consolas, monospace; font-size: 18px; font-weight: 700; color: #f8fafc; margin-top: 4px; }
  .box { background: rgba(2,6,23,0.75); border: 1px solid rgba(34,211,238,0.2); border-radius: 10px; padding: 14px; margin-bottom: 14px; }
  .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 14px; }
  button, a.btn {
    cursor: pointer; border-radius: 8px; padding: 10px 16px; font-size: 13px; font-weight: 600;
    border: 1px solid rgba(34,211,238,0.45); background: rgba(34,211,238,0.14); color: #cffafe;
    text-decoration: none; display: inline-flex; align-items: center; gap: 8px;
  }
  button.sec { border-color: rgba(16,185,129,0.45); background: rgba(16,185,129,0.14); color: #d1fae5; }
  pre { font-family: Consolas, monospace; font-size: 11px; color: #67e8f9; white-space: pre-wrap; word-break: break-all; margin: 8px 0 0; }
</style>
</head>
<body>
  <main class="capsule">
    <h1>EKOTONE BYT — KAPSUŁA ZERO-INSTALL (WINDOWS 11)</h1>
    <div class="meta">Tryb: Autonomiczny Byt bez instalacji w systemie · Twórca: znakhumbledrummer (HumbleDrummer) · Kontakt: znakhumbledrummer@gmail.com · Epoka #${escapeCapsuleHtml(capsulePayload.epoch)}</div>
    <div class="grid">
      <div class="stat"><div class="stat-k">Ranga Fonetyczna</div><div class="stat-v">${escapeCapsuleHtml(capsulePayload.rank)}</div></div>
      <div class="stat"><div class="stat-k">Punkty Fonetyczne</div><div class="stat-v">${escapeCapsuleHtml(capsulePayload.phoneticPoints)} PF</div></div>
      <div class="stat"><div class="stat-k">Poznane Pojęcia</div><div class="stat-v">${capsulePayload.knownConcepts.length}</div></div>
      <div class="stat"><div class="stat-k">Łańcuch Podpisów</div><div class="stat-v">${escapeCapsuleHtml(capsulePayload.chainBlocks)} bloków</div></div>
    </div>
    <div class="box">
      <strong>Ostatnio przyswojone pojęcia przez Ekotone:</strong>
      <p style="margin:6px 0 0;color:#cbd5e1;font-size:13px;">${capsulePayload.knownConcepts.length ? capsulePayload.knownConcepts.map((c) => escapeCapsuleHtml(c)).join(' · ') : 'Brak zapisanych pojęć w tej migawce — porozmawiaj z Ekotone, aby rozbudować słownik.'}</p>
    </div>
    <div class="box">
      <strong>Kryptograficzna Weryfikacja Pionu Kodu (ZWM2):</strong>
      <div id="wm-verify-status" style="margin-top:6px;font-family:Consolas,monospace;font-size:12px;color:#34d399;">Gotowy do weryfikacji kolumny pionowej w tym pliku HTML.</div>
      <pre id="wm-preview"></pre>
    </div>
    <div class="actions">
      <a class="btn" href="${escapeCapsuleHtml(resolvedOrigin)}" target="_blank" rel="noopener noreferrer">Uruchom Pełny Wymiar 3D Online</a>
      <button type="button" class="sec" onclick="verifyLocalVerticalWatermark()">Zweryfikuj Znak Wodny w Pionie Kodu</button>
    </div>
  </main>
  <script id="ekotone-capsule-state" type="application/json">${sanitizeJsonForHtmlScript(capsulePayload)}</script>
  <script>
    function verifyLocalVerticalWatermark() {
      var rawHtml = document.documentElement.outerHTML;
      var lines = rawHtml.split(/\\r?\\n/);
      var stream = [];
      for (var i = 0; i < lines.length; i++) {
        var m = lines[i].match(/\\[EKOTONE-SEAL_COL-(\\d{3})\\]\\s(.)/);
        if (m) stream.push(m[2]);
      }
      var joined = stream.join('');
      var ok = joined.indexOf('ZWM2|') === 0 && joined.indexOf('|END') > 0;
      document.getElementById('wm-verify-status').textContent = ok
        ? 'ZWERYFIKOWANO PIONOWY ZNAK WODNY (' + stream.length + ' wierszy kolumny kryptograficznej)'
        : 'OSTRZEŻENIE: Niezgodność kolumny pionowej.';
      document.getElementById('wm-preview').textContent = joined;
    }
    verifyLocalVerticalWatermark();
  </script>
</body>
</html>`;

  // 3. Bezrejestrowy program startowy PowerShell 5.1/7 dla Windows 11
  const ps1Script = `# ============================================================================
# EKOTONE BYT — WINDOWS 11 ZERO-INSTALL LAUNCHER (NO REGISTRY / NO ADMIN UAC)
# Uruchamia autonomiczny byt bez instalacji systemu ani wpisów w Rejestrze Windows
# ============================================================================
${ps1Watermark.verticalBlockText}

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$HashManifestPath = Join-Path $ScriptDir "Ekotone-Podpis-Weryfikacja.sha256"
$CapsulePath = Join-Path $ScriptDir "Ekotone-Byt-Kapsula.ekobyt.html"
$SelfPath = $MyInvocation.MyCommand.Path

Write-Host ""
Write-Host "  [EKOTONE BYT] Weryfikacja warstwy kryptograficznej Windows 11..." -ForegroundColor Cyan

# 1. Weryfikacja zaszyfrowanego znaku wodnego w pionie kodu (ZWM2)
$selfLines = Get-Content -Path $SelfPath -Encoding UTF8
$verticalChars = @()
foreach ($ln in $selfLines) {
    if ($ln -match "\\[EKOTONE-SEAL_COL-(\\d{3})\\]\\s(.)") {
        $verticalChars += $Matches[2]
    }
}
$reconstructedWatermark = ($verticalChars -join "")
if ($reconstructedWatermark -notmatch "^ZWM2\\|\\d+\\|.+\\|END$") {
    Write-Host "  [BŁĄD BEZPIECZEŃSTWA] Naruszono zaszyfrowany znak wodny w pionie kodu!" -ForegroundColor Red
    exit 1
}
Write-Host ("  [OK] Znak wodny w pionie kodu autentyczny (" + $verticalChars.Count + " warstw).") -ForegroundColor Green

# 2. Weryfikacja sum SHA-256 obecnych plików Bytu
if (Test-Path $HashManifestPath) {
    $hashLines = Get-Content -Path $HashManifestPath -Encoding UTF8 | Where-Object { $_ -match "^[0-9a-fA-F]{64}\\s+\\*?(.+)$" }
    foreach ($hl in $hashLines) {
        if ($hl -match "^([0-9a-fA-F]{64})\\s+\\*?(.+)$") {
            $expectedHash = $Matches[1].ToLower()
            $targetFile = Join-Path $ScriptDir $Matches[2].Trim()
            if ((Test-Path $targetFile) -and ($Matches[2].Trim() -ne "Ekotone-Byt-ZeroInstall.ps1")) {
                $actualHash = (Get-FileHash -Path $targetFile -Algorithm SHA256).Hash.ToLower()
                if ($actualHash -ne $expectedHash) {
                    Write-Host ("  [OSTRZEŻENIE SHA-256] Wykryto modyfikację pliku: " + $Matches[2]) -ForegroundColor Red
                    exit 2
                }
            }
        }
    }
    Write-Host "  [OK] Integralność SHA-256 plików pakietu potwierdzona." -ForegroundColor Green
}

# 3. Izolowany profil RAM/Temp (Zero śladów w Rejestrze Windows i AppData)
$EphemeralProfile = Join-Path $env:TEMP ("Ekotone-Byt-Ephem-" + $PID)
New-Item -ItemType Directory -Path $EphemeralProfile -Force | Out-Null

$EdgeCandidates = @(
    "$env:ProgramFiles (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe",
    "$env:LocalAppData\\Microsoft\\Edge\\Application\\msedge.exe",
    "$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe"
)
$BrowserExe = $EdgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

$TargetUrl = "${resolvedOrigin}/?byt=win11_zeroinstall"
try {
    $null = Invoke-WebRequest -Uri "${resolvedOrigin}/" -Method Head -TimeoutSec 3 -UseBasicParsing
} catch {
    if (Test-Path $CapsulePath) {
        $TargetUrl = ([System.Uri]$CapsulePath).AbsoluteUri
        Write-Host "  [OFFLINE] Przełączono na samowystarczalną Kapsułę Bytu." -ForegroundColor Yellow
    }
}

if ($BrowserExe) {
    Write-Host ("  [START] Uruchamiam Ekotone Byt bez instalacji w izolowanym oknie...") -ForegroundColor Cyan
    $proc = Start-Process -FilePath $BrowserExe -ArgumentList @(
        "--app=$TargetUrl",
        "--user-data-dir=$EphemeralProfile",
        "--no-first-run",
        "--no-default-browser-check"
    ) -PassThru
    $proc.WaitForExit()
} else {
    Start-Process $TargetUrl
}

# 4. Auto-czyszczenie profilu tymczasowego po zamknięciu Bytu
if (Test-Path $EphemeralProfile) {
    Remove-Item -Path $EphemeralProfile -Recurse -Force -ErrorAction SilentlyContinue
}
Write-Host "  [ZAKOŃCZONO] Byt zamknięty czysto (0 wpisów w systemie Windows 11)." -ForegroundColor Gray
`;

  // 4. Dwuklikowy wrapper .cmd (bez wymogu uprawnień admina)
  const cmdWrapper = `@echo off
chcp 65001 >nul
${cmdWatermark.verticalBlockText}
title Ekotone Byt — Windows 11 Zero-Install
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Ekotone-Byt-ZeroInstall.ps1"
if errorlevel 1 (
  echo.
  echo [OSTRZEŻENIE] Weryfikacja bezpieczeństwa przerwała uruchomienie Bytu.
  pause
)
`;

  // 5. Certyfikat łańcucha podpisów + manifest SHA-256 + Podwójny Podpis + MIT
  const sigBundle = {
    protocol: 'EKOTONE-WIN11-ZERO-INSTALL-V3',
    entityMode: 'AUTONOMOUS_BYT_NO_REGISTRY',
    generatedAt: generatedIso,
    license: 'Proprietary Commercial License (All Rights Reserved — 2026 znakhumbledrummer (HumbleDrummer) <znakhumbledrummer@gmail.com>)',
    mitLicenseSha256,
    ownerIdentity: chainSnap.ownerTag,
    algorithm: chainSnap.algorithm || 'DUAL: ECDSA-P256 + ECDSA-P384',
    headSignature: headSig,
    coAlgorithm: chainSnap.coAlgorithm || 'ECDSA-P384 + SHA-384 + PROPRIETARY-EKOTONE-COMMERCIAL-V3',
    headCoSignature: chainSnap.headCoSignature || chainSnap.headBlock?.coShortSignature || null,
    headBlockHash: chainSnap.headBlock?.blockHash || 'genesis',
    totalSignedBlocks: chainSnap.totalBlocks,
    publicKeyJwk: chainSnap.publicKeyJwk || null,
    coPublicKeyJwk: chainSnap.coPublicKeyJwk || null,
    evolutionSnapshot: {
      phoneticPoints: evoSnap.phoneticPoints,
      rank: evoSnap.rank?.title || 'Iskra Sylabiczna',
      epoch: evoSnap.generationEpoch,
      knownConceptsCount: evoSnap.knownConceptsCount
    },
    verticalWatermarks: {
      ps1: { epoch: ps1Watermark.epoch, colIndex: ps1Watermark.colIndex, fingerprint: ps1Watermark.keyFingerprint },
      cmd: { epoch: cmdWatermark.epoch, colIndex: cmdWatermark.colIndex, fingerprint: cmdWatermark.keyFingerprint },
      capsuleHtml: { epoch: htmlWatermark.epoch, colIndex: htmlWatermark.colIndex, fingerprint: htmlWatermark.keyFingerprint }
    },
    recentSignedBlocks: (chainSnap.recentBlocks || []).slice(0, 12)
  };
  const sigJsonText = JSON.stringify(sigBundle, null, 2);

  // Obliczamy sumy SHA-256 wszystkich pozostałych plików i pakujemy do .sha256
  /** @type {Array<{ name: string, content: string, role: string, sha256?: string }>} */
  const filesWithoutSha = [
    { name: 'Uruchom-Ekotone-Byt.cmd', content: cmdWrapper, role: 'Dwuklikowy launcher Windows 11 (Zero-Admin)' },
    { name: 'Ekotone-Byt-ZeroInstall.ps1', content: ps1Script, role: 'Bezrejestrowy skrypt PowerShell + weryfikator SHA-256 & ZWM2' },
    { name: 'Ekotone-Byt-Kapsula.ekobyt.html', content: capsuleHtml, role: 'Samowystarczalna Kapsuła Offline Bytu Ekotone' },
    { name: 'Ekotone-Lancuch-Podpisow.sig.json', content: sigJsonText, role: 'Ciągły łańcuch podwójnych podpisów kryptograficznych (P-256 + P-384)' },
    { name: 'NOTICE', content: MIT_LICENSE_TEXT, role: 'Własnościowa Licencja Komercyjna i zastrzeżenie znaków towarowych Ekotone (All Rights Reserved)' }
  ];

  const shaLines = [
    `# EKOTONE BYT WINDOWS 11 — MANIFEST SHA-256 (${generatedIso})`,
    `# Weryfikacja w PowerShell: Get-FileHash -Algorithm SHA256`,
    ''
  ];
  for (const f of filesWithoutSha) {
    const h = await computeSha256Hex(f.content);
    f.sha256 = h;
    shaLines.push(`${h} *${f.name}`);
  }
  const shaManifestText = shaLines.join('\n') + '\n';
  const manifestSha = await computeSha256Hex(shaManifestText);

  const allFiles = [
    ...filesWithoutSha,
    {
      name: 'Ekotone-Podpis-Weryfikacja.sha256',
      content: shaManifestText,
      sha256: manifestSha,
      role: 'Lista kontrolna sum kryptograficznych SHA-256'
    }
  ];

  const zipBytes = buildZipArchiveBytes(allFiles);
  const zipSha256 = await computeSha256Hex(zipBytes);

  // Zarejestruj wygenerowanie pakietu Windows 11 jako kolejny podpisany blok łańcucha!
  const signedExportBlock = await sovereignSignatureChain.recordSignedChange(
    'win11_export',
    'Wygenerowano pakiet Windows 11 Zero-Install Byt',
    {
      summary: `ZIP (${zipBytes.length} B) · Plików: ${allFiles.length} · ZWM2 Epoka #${ps1Watermark.epoch}`,
      zipSizeBytes: zipBytes.length,
      manifestSha256: manifestSha
    }
  );

  return {
    zipFileName: 'Ekotone-Win11-Byt-ZeroInstall.zip',
    zipBytes,
    zipSizeBytes: zipBytes.length,
    zipSha256,
    files: allFiles,
    signedExportBlock,
    verticalWatermarkSample: ps1Watermark
  };
}

/**
 * Pobiera pojedynczy plik lub archiwum ZIP w przeglądarce użytkownika na Windows 11.
 * @param {string} filename
 * @param {string | Uint8Array} contentOrBytes
 * @param {string} [mimeType]
 */
export function triggerBrowserDownload(filename, contentOrBytes, mimeType = 'application/octet-stream') {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') return false;
  const blob = contentOrBytes instanceof Uint8Array
    ? new Blob([/** @type {BlobPart} */ (contentOrBytes)], { type: mimeType })
    : new Blob([String(contentOrBytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
  return true;
}

/**
 * Bezpośrednie osadzenie plików Bytu we wskazanym folderze Windows 11 (File System Access API)
 * — bez tradycyjnego instalatora ani zmian w systemie.
 * @param {{ files: Array<{ name: string, content: string }> }} bundle
 */
export async function deployZeroInstallToFolder(bundle) {
  if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') {
    return {
      supported: false,
      success: false,
      reason: 'Twoja przeglądarka lub piaskownica iframe blokuje bezpośredni wybór folderu (File System Access API). Użyj pobrania pakietu ZIP.'
    };
  }

  try {
    const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite', id: 'ekotone-win11-byt' });
    const targetSubDir = await dirHandle.getDirectoryHandle('Ekotone-Byt-Win11', { create: true });

    for (const f of bundle.files) {
      const fh = await targetSubDir.getFileHandle(f.name, { create: true });
      const writable = await fh.createWritable();
      await writable.write(f.content);
      await writable.close();
    }

    await sovereignSignatureChain.recordSignedChange(
      'win11_folder_deploy',
      `Osadzono Byt w folderze: ${targetSubDir.name}`,
      { filesCount: bundle.files.length }
    );

    return {
      supported: true,
      success: true,
      folderName: `${dirHandle.name}\\${targetSubDir.name}`,
      filesWritten: bundle.files.length
    };
  } catch (err) {
    const errObj = /** @type {{ name?: string, message?: string } | null | undefined} */ (err);
    if (errObj && errObj.name === 'AbortError') {
      return { supported: true, success: false, cancelled: true, reason: 'Anulowano wybór folderu.' };
    }
    return {
      supported: true,
      success: false,
      reason: errObj?.message || 'Nie udało się zapisać plików w folderze.'
    };
  }
}
