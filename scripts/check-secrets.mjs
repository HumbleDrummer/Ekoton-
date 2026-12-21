#!/usr/bin/env node
// Local zero-dependency secret scanner for Ekotone 3D.
// Never prints matched secret values — outputs only file:line and rule name.

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const EXCLUDE_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  '.aistudio',
  'coverage',
  '.cache'
]);
const SCAN_EXTS = new Set([
  '.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx',
  '.json', '.md', '.yml', '.yaml', '.sh', '.html', '.css', '.txt', '.env', '.example'
]);

const RULES = [
  { name: 'google_api_key', regex: /AIzaSy[0-9A-Za-z_-]{20,}/ },
  { name: 'openai_api_key', regex: /\bsk-[A-Za-z0-9]{20,}/ },
  { name: 'anthropic_api_key', regex: /\bsk-ant-[A-Za-z0-9_-]{20,}/ },
  { name: 'github_pat', regex: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: 'github_fine_grained_pat', regex: /\bgithub_pat_[A-Za-z0-9_]{30,}/ },
  { name: 'aws_access_key_id', regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'slack_token', regex: /\bxox[baprs]-[0-9A-Za-z-]{10,}/ },
  { name: 'stripe_live_secret', regex: /\bsk_live_[0-9A-Za-z]{16,}/ },
  { name: 'private_key_block', regex: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----/ },
  { name: 'hardcoded_secret_assignment', regex: /(?:ADMIN_UNLOCK_SECRET|SESSION_SIGNING_SECRET|GEMINI_API_KEY)\s*=\s*['"]?[A-Za-z0-9/+_=.-]{12,}/ }
];

const IGNORE_FILES = new Set([
  'scripts/check-secrets.mjs',
  'sbom.json',
  'package-lock.json'
]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (EXCLUDE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, out);
    } else if (entry.isFile()) {
      const rel = path.relative(ROOT, full).replace(/\\/g, '/');
      if (IGNORE_FILES.has(rel)) continue;
      if (entry.name === '.env' || entry.name === '.env.local') continue;
      const ext = path.extname(entry.name).toLowerCase();
      if (SCAN_EXTS.has(ext) || entry.name === '.env.example') {
        out.push({ full, rel });
      }
    }
  }
  return out;
}

const findings = [];
const files = walk(ROOT);
for (const { full, rel } of files) {
  let content;
  try {
    content = fs.readFileSync(full, 'utf8');
  } catch {
    continue;
  }
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const rule of RULES) {
      if (rule.regex.test(line)) {
        findings.push({ file: rel, line: i + 1, rule: rule.name });
      }
    }
  }
}

if (findings.length > 0) {
  console.error(`SECRET SCAN FAILED: ${findings.length} potential finding(s) across ${files.length} files.`);
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line} [${f.rule}]`);
  }
  process.exit(1);
}

console.log(`SECRET SCAN PASSED: 0 findings across ${files.length} files.`);
