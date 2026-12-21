// Zero-dependency local .env loader for Ekotone 3D (server.js & vite.config.ts).
// Strict precedence: already-defined process.env keys (Secret Manager / shell) are NEVER overwritten.
const fs = require('fs');
const path = require('path');

function parseEnvContent(raw) {
  const result = {};
  const lines = String(raw || '').split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const line = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
      (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

function loadLocalEnvFiles({ cwd = process.cwd(), mode = process.env.NODE_ENV || 'development' } = {}) {
  const candidates = process.env.ENV_FILE_PATH
    ? [path.resolve(cwd, process.env.ENV_FILE_PATH)]
    : [
        path.join(cwd, '.env'),
        path.join(cwd, '.env.local'),
        path.join(cwd, `.env.${mode}`),
        path.join(cwd, `.env.${mode}.local`)
      ];

  const merged = {};
  const loadedFiles = [];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      Object.assign(merged, parseEnvContent(content));
      loadedFiles.push(path.basename(filePath));
    } catch {
      // ignore unreadable local env file
    }
  }

  const appliedKeys = [];
  for (const [key, val] of Object.entries(merged)) {
    // Preserve existing process.env values & secrets (even explicit empty string in tests)
    if (Object.prototype.hasOwnProperty.call(process.env, key)) {
      continue;
    }
    process.env[key] = val;
    appliedKeys.push(key);
  }

  return { loadedFiles, appliedKeys };
}

module.exports = {
  parseEnvContent,
  loadLocalEnvFiles
};
