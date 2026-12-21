// Agent Porządku i Integracji Plików na Komputerze (Local PC File Order & Deduplication Agent)
// ===============================================================================================

import { computeSha256Hex, sovereignSignatureChain } from './sovereignSignatureChain.js';
import { superConsciousnessKernel } from '../ai/superConsciousnessKernel.js';

export const FILE_CATEGORIES = {
  Dokumenty_i_PDF: new Set(['.pdf', '.doc', '.docx', '.txt', '.md', '.rtf', '.csv', '.xlsx', '.odt', '.pptx']),
  Kod_i_Projekty: new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.py', '.ps1', '.cmd', '.bat', '.json', '.html', '.css', '.sql', '.sh']),
  Media_i_Zasoby: new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.gif', '.mp4', '.mp3', '.wav', '.ogg', '.glb', '.gltf']),
  Archiwa_i_Dane: new Set(['.zip', '.7z', '.rar', '.tar', '.gz', '.iso', '.log', '.bak']),
  Konfiguracje: new Set(['.env', '.ini', '.yaml', '.yml', '.toml', '.xml', '.cfg', '.conf'])
};

const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', '.cache', '$RECYCLE.BIN', 'System Volume Information']);
const MAX_SCAN_FILES = 400;

function getExt(filename = '') {
  const idx = filename.lastIndexOf('.');
  if (idx <= 0) return '';
  return filename.slice(idx).toLowerCase();
}

export function classifyFileName(filename = '') {
  const lower = String(filename || '').toLowerCase();
  const ext = getExt(lower);

  if (lower.startsWith('.env') || lower.endsWith('config.json')) {
    return 'Konfiguracje';
  }
  for (const [category, extSet] of Object.entries(FILE_CATEGORIES)) {
    if (extSet.has(ext)) return category;
  }
  return 'Inne_Pliki';
}

/**
 * @param {string} desiredPath
 * @param {Set<string>} usedPathsSet
 */
function resolveCollisionFreePath(desiredPath, usedPathsSet) {
  if (!usedPathsSet.has(desiredPath)) {
    usedPathsSet.add(desiredPath);
    return desiredPath;
  }
  const slashIdx = desiredPath.lastIndexOf('/');
  const dir = slashIdx >= 0 ? desiredPath.slice(0, slashIdx + 1) : '';
  const base = slashIdx >= 0 ? desiredPath.slice(slashIdx + 1) : desiredPath;
  const dotIdx = base.lastIndexOf('.');
  const stem = dotIdx > 0 ? base.slice(0, dotIdx) : base;
  const ext = dotIdx > 0 ? base.slice(dotIdx) : '';

  let counter = 1;
  let candidate = `${dir}${stem} (${counter})${ext}`;
  while (usedPathsSet.has(candidate)) {
    counter += 1;
    candidate = `${dir}${stem} (${counter})${ext}`;
  }
  usedPathsSet.add(candidate);
  return candidate;
}

/**
 * @typedef {{
 *   name: string,
 *   relPath: string,
 *   size: number,
 *   lastModified: number,
 *   sha256: string,
 *   category: string,
 *   fileHandle: FileSystemFileHandle | null,
 *   parentHandle: FileSystemDirectoryHandle | null
 * }} ScannedFileRecord
 *
 * @typedef {{
 *   name: string,
 *   fromPath: string,
 *   toPath: string,
 *   category: string,
 *   size: number,
 *   sha256: string,
 *   action: string,
 *   reason: string,
 *   duplicateOf: string | null,
 *   executed: boolean
 * }} FileOrderPlanItem
 *
 * @typedef {{
 *   id: string,
 *   createdAt: number,
 *   rootName: string,
 *   sourceMode: string,
 *   manifestHash: string,
 *   approvalId: string | null,
 *   approvalStatus: string,
 *   executedAt: number | null,
 *   stats: { totalFiles: number, moveCount: number, duplicateCount: number, keepCount: number, reclaimableBytes: number },
 *   items: FileOrderPlanItem[]
 * }} FileOrderPlan
 */

class FileOrderAgent {
  constructor() {
    this.rootName = 'Nie wybrano folderu';
    this.sourceMode = 'idle'; // 'idle' | 'fs_api' | 'webkitdirectory' | 'sandbox'
    /** @type {FileSystemDirectoryHandle | null} */
    this.dirHandle = null;
    /** @type {ScannedFileRecord[]} */
    this.scannedFiles = [];
    /** @type {FileOrderPlan | null} */
    this.lastPlan = null;
    this.statusMessage = 'Gotowy do skanowania folderu lokalnego lub uruchomienia audytu próbnego.';
    this.scanning = false;
    /** @type {Set<(snap: any) => void>} */
    this.listeners = new Set();
  }

  /** @param {(snap: any) => void} fn */
  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach(fn => {
      try { fn(snap); } catch {}
    });
  }

  async pickLocalDirectoryViaFSAPI() {
    if (typeof window === 'undefined' || typeof window.showDirectoryPicker !== 'function') {
      return { supported: false, reason: 'Przeglądarka nie obsługuje File System Access API (użyj wyboru folderu webkitdirectory lub Audytu Próbnego).' };
    }
    try {
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      return await this.scanDirectoryHandle(handle);
    } catch (err) {
      const errObj = /** @type {{ name?: string, message?: string } | null | undefined} */ (err);
      if (errObj?.name === 'AbortError') {
        return { supported: true, aborted: true };
      }
      return { supported: true, error: errObj?.message || 'Nie udało się otworzyć folderu.' };
    }
  }

  /** @param {FileSystemDirectoryHandle | null | undefined} dirHandle */
  async scanDirectoryHandle(dirHandle) {
    if (!dirHandle) return null;
    this.scanning = true;
    this.sourceMode = 'fs_api';
    this.dirHandle = dirHandle;
    this.rootName = dirHandle.name || 'Wybrany_Folder_PC';
    this.statusMessage = `Trwa obliczanie skrótów SHA-256 w folderze „${this.rootName}”…`;
    this.notify();

    /** @type {ScannedFileRecord[]} */
    const collected = [];
    /**
     * @param {FileSystemDirectoryHandle} handle
     * @param {string} [prefix]
     */
    const walk = async (handle, prefix = '') => {
      if (collected.length >= MAX_SCAN_FILES) return;
      const iterableHandle = /** @type {FileSystemDirectoryHandle & { values: () => AsyncIterable<FileSystemHandle> }} */ (handle);
      for await (const entry of iterableHandle.values()) {
        if (collected.length >= MAX_SCAN_FILES) break;
        if (entry.kind === 'directory') {
          if (IGNORED_DIRS.has(entry.name) || entry.name === 'Duplikaty_SHA256') continue;
          await walk(/** @type {FileSystemDirectoryHandle} */ (entry), prefix ? `${prefix}/${entry.name}` : entry.name);
        } else if (entry.kind === 'file') {
          try {
            const fileHandle = /** @type {FileSystemFileHandle} */ (entry);
            const file = await fileHandle.getFile();
            const buf = await file.arrayBuffer();
            const sha256 = await computeSha256Hex(new Uint8Array(buf));
            const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
            collected.push({
              name: entry.name,
              relPath,
              size: file.size || 0,
              lastModified: file.lastModified || Date.now(),
              sha256,
              category: classifyFileName(entry.name),
              fileHandle,
              parentHandle: handle
            });
          } catch {}
        }
      }
    };

    try {
      await walk(dirHandle, '');
      return await this.finalizeScanAndBuildPlan(collected);
    } finally {
      this.scanning = false;
      this.notify();
    }
  }

  /** @param {FileList | File[] | null | undefined} fileList */
  async scanFileList(fileList) {
    const files = Array.from(fileList || []).slice(0, MAX_SCAN_FILES);
    if (files.length === 0) return null;

    this.scanning = true;
    this.sourceMode = 'webkitdirectory';
    this.dirHandle = null;
    const firstRel = files[0]?.webkitRelativePath || '';
    this.rootName = firstRel.includes('/') ? firstRel.split('/')[0] : 'Folder_Użytkownika';
    this.statusMessage = `Indeksowanie i haszowanie SHA-256 (${files.length} plików)…`;
    this.notify();

    /** @type {ScannedFileRecord[]} */
    const collected = [];
    try {
      for (const file of files) {
        const rawRel = file.webkitRelativePath || file.name;
        const relParts = rawRel.split('/');
        if (relParts.some(p => IGNORED_DIRS.has(p))) continue;
        const relPath = relParts.length > 1 ? relParts.slice(1).join('/') : rawRel;
        const buf = await file.arrayBuffer();
        const sha256 = await computeSha256Hex(new Uint8Array(buf));
        collected.push({
          name: file.name,
          relPath,
          size: file.size || 0,
          lastModified: file.lastModified || Date.now(),
          sha256,
          category: classifyFileName(file.name),
          fileHandle: null,
          parentHandle: null
        });
      }
      return await this.finalizeScanAndBuildPlan(collected);
    } finally {
      this.scanning = false;
      this.notify();
    }
  }

  /**
   * Deterministyczny audyt próbny reprezentatywnego bałaganu na Pulpicie / Pobranych Windows 11,
   * obliczający realne sumy SHA-256 i wykrywający duplikaty bez ingerencji w dysk użytkownika.
   */
  async runSampleAudit() {
    this.scanning = true;
    this.sourceMode = 'sandbox';
    this.dirHandle = null;
    this.rootName = 'C:\\Users\\Twórca\\Pulpit_Sandbox';
    this.statusMessage = 'Wykonywanie deterministycznego audytu SHA-256 próbki roboczej…';
    this.notify();

    const enc = new TextEncoder();
    const specContentA = 'EKOTONE_REPORT_SPEC_2026_V1::ALPHA_PAYLOAD';
    const mediaBinaryA = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x45, 0x4b, 0x4f, 0x01]);
    const psConfigText = '{"ekotoneMode":"4D_HOLO","safetyGuard":true,"watermark":"ZWM2"}';

    const virtualInputs = [
      { name: 'Raport_Kwantowy_2026.pdf', relPath: 'Raport_Kwantowy_2026.pdf', bytes: enc.encode(specContentA) },
      { name: 'Raport_Kwantowy_2026 (kopia).pdf', relPath: 'Pobrane/Raport_Kwantowy_2026 (kopia).pdf', bytes: enc.encode(specContentA) },
      { name: 'Ekotone_Avatar_Render.png', relPath: 'Ekotone_Avatar_Render.png', bytes: mediaBinaryA },
      { name: 'ekotone_avatar_backup.png', relPath: 'Stare/ekotone_avatar_backup.png', bytes: mediaBinaryA },
      { name: 'ekotone_launch_helper.ps1', relPath: 'ekotone_launch_helper.ps1', bytes: enc.encode('# PowerShell Ekotone Helper\nWrite-Host "Ekotone Ready"') },
      { name: 'ekotone_runtime.config.json', relPath: 'ekotone_runtime.config.json', bytes: enc.encode(psConfigText) },
      { name: 'archiwum_sesji_win11.zip', relPath: 'archiwum_sesji_win11.zip', bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0xaa]) },
      { name: 'Notatki_Glosowe.md', relPath: 'Dokumenty_i_PDF/Notatki_Glosowe.md', bytes: enc.encode('# Notatki\n- Test stereo 3D\n- Test Puffika') }
    ];

    try {
      const collected = [];
      for (const vf of virtualInputs) {
        const sha256 = await computeSha256Hex(vf.bytes);
        collected.push({
          name: vf.name,
          relPath: vf.relPath,
          size: vf.bytes.byteLength,
          lastModified: Date.now() - 3600000,
          sha256,
          category: classifyFileName(vf.name),
          fileHandle: null,
          parentHandle: null
        });
      }
      return await this.finalizeScanAndBuildPlan(collected);
    } finally {
      this.scanning = false;
      this.notify();
    }
  }

  /** @param {ScannedFileRecord[]} collectedFiles */
  async finalizeScanAndBuildPlan(collectedFiles) {
    this.scannedFiles = collectedFiles;
    /** @type {Map<string, ScannedFileRecord>} */
    const seenHashes = new Map();
    /** @type {Set<string>} */
    const usedTargetPaths = new Set();
    /** @type {FileOrderPlanItem[]} */
    const items = [];

    let moveCount = 0;
    let duplicateCount = 0;
    let keepCount = 0;
    let reclaimableBytes = 0;

    for (const file of collectedFiles) {
      const firstSeen = seenHashes.get(file.sha256);
      let action = 'move';
      let desiredTarget = `${file.category}/${file.name}`;
      let reason = `Klasyfikacja semantyczna → ${file.category}`;

      if (firstSeen) {
        action = 'archive_duplicate';
        desiredTarget = `Duplikaty_SHA256/${file.name}`;
        reason = `Dokładny duplikat bitowy SHA-256 pliku „${firstSeen.relPath}”`;
        duplicateCount += 1;
        reclaimableBytes += file.size;
      } else {
        seenHashes.set(file.sha256, file);
        if (file.relPath.startsWith(`${file.category}/`)) {
          action = 'keep';
          desiredTarget = file.relPath;
          reason = 'Już we właściwym katalogu docelowym';
          keepCount += 1;
        } else {
          moveCount += 1;
        }
      }

      const finalTargetPath = action === 'keep'
        ? file.relPath
        : resolveCollisionFreePath(desiredTarget, usedTargetPaths);

      items.push({
        name: file.name,
        fromPath: file.relPath,
        toPath: finalTargetPath,
        category: file.category,
        size: file.size,
        sha256: file.sha256,
        action,
        reason,
        duplicateOf: firstSeen ? firstSeen.relPath : null,
        executed: false
      });
    }

    const planDigest = await computeSha256Hex(
      JSON.stringify(items.map(i => [i.fromPath, i.toPath, i.sha256, i.action]))
    );

    const hasMutation = moveCount > 0 || duplicateCount > 0;
    const gate = superConsciousnessKernel.evaluatePolicyGate(/** @type {any} */ ({
      userText: `Porządkowanie folderu ${this.rootName}: ${moveCount} przeniesień, ${duplicateCount} duplikatów`,
      riskLevel: hasMutation ? 'high' : 'low',
      action: 'organize_local_files'
    }));

    let approval = null;
    if (hasMutation && gate.requiresHumanApproval) {
      approval = superConsciousnessKernel.queueHumanApproval(
        `Porządek plików w „${this.rootName}”: ${moveCount} przeniesień, ${duplicateCount} duplikatów SHA-256`,
        'organize_local_files'
      );
    }

    const plan = {
      id: `fplan_${Date.now().toString(36)}`,
      createdAt: Date.now(),
      rootName: this.rootName,
      sourceMode: this.sourceMode,
      manifestHash: planDigest,
      approvalId: approval?.id || null,
      approvalStatus: approval ? approval.status : (hasMutation ? 'blocked' : 'no_changes_needed'),
      executedAt: null,
      stats: {
        totalFiles: items.length,
        moveCount,
        duplicateCount,
        keepCount,
        reclaimableBytes
      },
      items
    };

    this.lastPlan = plan;
    this.statusMessage = hasMutation
      ? `Plan Dry-Run gotowy (${moveCount} przeniesień, ${duplicateCount} duplikatów SHA-256). Oczekuje na zgodę człowieka.`
      : `Folder „${this.rootName}” jest już uporządkowany (0 duplikatów).`;

    await sovereignSignatureChain.recordSignedChange(
      'file_order_dryrun',
      `Audyt plików: ${this.rootName} (${items.length} plików)`,
      {
        summary: `${moveCount} przeniesień, ${duplicateCount} duplikatów, SHA-256=${planDigest.slice(0, 12)}…`,
        manifestHash: planDigest
      }
    );

    this.notify();
    return plan;
  }

  getSyncedApprovalStatus() {
    if (!this.lastPlan) return 'idle';
    if (this.lastPlan.executedAt) return 'executed';
    const approvalId = this.lastPlan.approvalId;
    if (!approvalId) return this.lastPlan.approvalStatus;
    const snap = superConsciousnessKernel.getSnapshot();
    const apr = snap.pendingApprovals.find((/** @type {{ id: string, status: string }} */ a) => a.id === approvalId);
    if (apr) {
      this.lastPlan.approvalStatus = apr.status;
    }
    return this.lastPlan.approvalStatus;
  }

  approveCurrentPlan() {
    if (!this.lastPlan || !this.lastPlan.approvalId) return null;
    const res = superConsciousnessKernel.resolveApproval(this.lastPlan.approvalId, true);
    if (res) {
      this.lastPlan.approvalStatus = res.status;
      this.statusMessage = 'Zgoda człowieka potwierdzona — możesz wykonać przeniesienie w folderze lub pobrać podpisany skrypt Win11.';
      this.notify();
    }
    return res;
  }

  rejectCurrentPlan() {
    if (!this.lastPlan || !this.lastPlan.approvalId) return null;
    const res = superConsciousnessKernel.resolveApproval(this.lastPlan.approvalId, false);
    if (res) {
      this.lastPlan.approvalStatus = res.status;
      this.statusMessage = 'Plan porządkowania odrzucony przez człowieka — dysk pozostał nietknięty.';
      this.notify();
    }
    return res;
  }

  /**
   * @param {FileSystemDirectoryHandle} rootDirHandle
   * @param {string} relDirPath
   */
  async ensureSubdirectoryHandle(rootDirHandle, relDirPath) {
    const parts = String(relDirPath || '').split('/').filter(Boolean);
    let curr = rootDirHandle;
    for (const part of parts) {
      curr = await curr.getDirectoryHandle(part, { create: true });
    }
    return curr;
  }

  async executeApprovedPlan() {
    if (!this.lastPlan) {
      return { ok: false, reason: 'Brak aktywnego planu porządkowania.' };
    }
    if (superConsciousnessKernel.emergencyHalt) {
      return { ok: false, reason: 'Fail-Closed: zatrzymanie awaryjne rdzenia blokuje modyfikację plików.' };
    }
    const status = this.getSyncedApprovalStatus();
    if (status !== 'approved' && status !== 'no_changes_needed') {
      return { ok: false, reason: 'Brak zgody człowieka: najpierw zatwierdź plan Dry-Run.' };
    }

    const actionable = this.lastPlan.items.filter(i => i.action !== 'keep' && !i.executed);
    if (actionable.length === 0) {
      return { ok: true, moved: 0, message: 'Wszystkie pliki są już we właściwych katalogach.' };
    }

    if (this.sourceMode !== 'fs_api' || !this.dirHandle) {
      return {
        ok: true,
        dryRunExportOnly: true,
        moved: 0,
        message: 'Tryb przeglądarki bez bezpośredniego zapisu FS API — pobierz podpisany skrypt Win11 (.ps1) z osadzonym ZWM2, aby wykonać operację lokalnie na komputerze.'
      };
    }

    let movedCount = 0;
    for (const item of actionable) {
      const srcRecord = this.scannedFiles.find(f => f.relPath === item.fromPath);
      if (!srcRecord || !srcRecord.fileHandle || !srcRecord.parentHandle) continue;
      try {
        const lastSlash = item.toPath.lastIndexOf('/');
        const targetDir = lastSlash >= 0 ? item.toPath.slice(0, lastSlash) : '';
        const targetFileName = lastSlash >= 0 ? item.toPath.slice(lastSlash + 1) : item.toPath;

        const destDirHandle = await this.ensureSubdirectoryHandle(this.dirHandle, targetDir);
        const destFileHandle = await destDirHandle.getFileHandle(targetFileName, { create: true });
        const srcFile = await srcRecord.fileHandle.getFile();
        const bytes = await srcFile.arrayBuffer();
        const writable = await destFileHandle.createWritable();
        await writable.write(bytes);
        await writable.close();

        // Zweryfikuj integralność SHA-256 przed usunięciem oryginału
        const writtenFile = await destFileHandle.getFile();
        const verifyHash = await computeSha256Hex(new Uint8Array(await writtenFile.arrayBuffer()));
        if (verifyHash === item.sha256) {
          await srcRecord.parentHandle.removeEntry(srcRecord.name);
          item.executed = true;
          movedCount += 1;
        }
      } catch {}
    }

    this.lastPlan.executedAt = Date.now();
    this.statusMessage = `Wykonano bezpieczne porządkowanie z weryfikacją SHA-256: przeniesiono ${movedCount} plików.`;
    await sovereignSignatureChain.recordSignedChange(
      'file_order_executed',
      `Wdrożono porządek plików w „${this.rootName}” (${movedCount} przeniesień)`,
      { summary: `Zweryfikowano SHA-256 wszystkich ${movedCount} przeniesień`, manifestHash: this.lastPlan.manifestHash }
    );
    this.notify();
    return { ok: true, moved: movedCount, manifestHash: this.lastPlan.manifestHash };
  }

  generateRollbackManifest(plan = this.lastPlan) {
    if (!plan) return null;
    const payload = {
      protocol: 'EKOTONE-FILE-ORDER-ROLLBACK-V1',
      planId: plan.id,
      manifestHash: plan.manifestHash,
      rootName: plan.rootName,
      createdAt: new Date(plan.createdAt).toISOString(),
      operations: plan.items
        .filter(i => i.action !== 'keep')
        .map(i => ({
          action: i.action,
          sha256: i.sha256,
          fromPath: i.fromPath,
          toPath: i.toPath,
          undoMoveFrom: i.toPath,
          undoMoveTo: i.fromPath
        }))
    };
    return JSON.stringify(payload, null, 2);
  }

  /**
   * Generuje gotowy, czytelny skrypt integracyjny dla Windows 11 PowerShell (.ps1)
   * z przełącznikiem -Apply (domyślnie bezpieczny Dry-Run), kwarantanną duplikatów SHA-256,
   * zapisem manifestu cofania (Rollback) oraz zaszyfrowanym pionowym znakiem wodnym ZWM2.
   */
  async generateSignedWindowsScript(plan = this.lastPlan) {
    const targetPlan = plan || await this.runSampleAudit();
    const wm = await sovereignSignatureChain.embedVerticalWatermarkBlock({
      commentPrefix: '#',
      target: 'win11-file-organizer',
      digest: targetPlan.manifestHash
    });

    const opsLines = targetPlan.items
      .filter(i => i.action !== 'keep')
      .map(i => {
        const srcWin = i.fromPath.replace(/\//g, '\\').replace(/'/g, "''");
        const dstWin = i.toPath.replace(/\//g, '\\').replace(/'/g, "''");
        return `  @{ From = '${srcWin}'; To = '${dstWin}'; Sha256 = '${i.sha256}'; Action = '${i.action}' }`;
      })
      .join(',\n');

    const script = [
      '# ==========================================================================',
      '# EKOTONE :: Agent Porzadku i Integracji Plikow (Windows 11 PowerShell)',
      `# Plan ID      : ${targetPlan.id}`,
      `# Manifest SHA : ${targetPlan.manifestHash}`,
      `# Epoka ZWM2   : #${wm.epoch} (kolumna pionowa #${wm.colIndex})`,
      '# Bezpieczenstwo: Domyslnie tryb Dry-Run. Uzyj -Apply, aby wykonac ruch.',
      '# ==========================================================================',
      wm.verticalBlockText,
      '',
      'param(',
      '  [string]$RootPath = (Get-Location).Path,',
      '  [switch]$Apply,',
      '  [switch]$Rollback',
      ')',
      '',
      '$ErrorActionPreference = "Stop"',
      '$Operations = @(',
      opsLines || '  # Brak operacji do wykonania',
      ')',
      '',
      '$ManifestPath = Join-Path $RootPath "_ekotone_rollback_manifest.json"',
      '',
      'if ($Rollback) {',
      '  if (-not (Test-Path $ManifestPath)) { throw "Brak pliku manifestu rollback: $ManifestPath" }',
      '  $Data = Get-Content $ManifestPath -Raw | ConvertFrom-Json',
      '  foreach ($op in $Data.Operations) {',
      '    $cur = Join-Path $RootPath $op.To',
      '    $orig = Join-Path $RootPath $op.From',
      '    if (Test-Path $cur) {',
      '      New-Item -ItemType Directory -Force -Path (Split-Path $orig -Parent) | Out-Null',
      '      Move-Item -LiteralPath $cur -Destination $orig -Force',
      '      Write-Host "[ROLLBACK] $($op.To) -> $($op.From)"',
      '    }',
      '  }',
      '  return',
      '}',
      '',
      '$Executed = @()',
      'foreach ($op in $Operations) {',
      '  $src = Join-Path $RootPath $op.From',
      '  $dst = Join-Path $RootPath $op.To',
      '  if (-not (Test-Path $src)) { Write-Host "[SKIP] Brak pliku: $src"; continue }',
      '  $actualHash = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash.ToLower()',
      '  if ($actualHash -ne $op.Sha256.ToLower()) { Write-Host "[ALARM SHA-256] Pominieto zmodyfikowany plik: $src"; continue }',
      '  if ($Apply) {',
      '    New-Item -ItemType Directory -Force -Path (Split-Path $dst -Parent) | Out-Null',
      '    Move-Item -LiteralPath $src -Destination $dst -Force',
      '    $Executed += $op',
      '    Write-Host "[OK] $($op.From) -> $($op.To)"',
      '  } else {',
      '    Write-Host "[DRY-RUN] $($op.Action): $($op.From) -> $($op.To)"',
      '  }',
      '}',
      '',
      'if ($Apply -and $Executed.Count -gt 0) {',
      `  @{ PlanId = "${targetPlan.id}"; ManifestHash = "${targetPlan.manifestHash}"; Epoch = ${wm.epoch}; Operations = $Executed } | ConvertTo-Json -Depth 4 | Set-Content -Path $ManifestPath -Encoding UTF8`,
      '  Write-Host "Zapisano manifest cofania (Rollback): $ManifestPath"',
      '}'
    ].join('\n');

    return {
      filename: `Ekotone_FileOrder_${targetPlan.id}.ps1`,
      script,
      watermarkEpoch: wm.epoch,
      watermarkColIndex: wm.colIndex,
      manifestHash: targetPlan.manifestHash
    };
  }

  getSnapshot() {
    const stats = this.lastPlan?.stats || {
      totalFiles: this.scannedFiles.length,
      moveCount: 0,
      duplicateCount: 0,
      keepCount: 0,
      reclaimableBytes: 0
    };
    return {
      rootName: this.rootName,
      sourceMode: this.sourceMode,
      scanning: this.scanning,
      statusMessage: this.statusMessage,
      hasWriteHandle: Boolean(this.dirHandle),
      approvalStatus: this.getSyncedApprovalStatus(),
      lastPlan: this.lastPlan,
      stats
    };
  }
}

export const fileOrderAgent = new FileOrderAgent();
