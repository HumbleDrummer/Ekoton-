import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();

const securityCore = require(path.join(ROOT, 'securityMiddlewareCore.cjs'));
const releaseAuthPath = path.join(ROOT, 'releaseAuthCore.cjs');

function loadFreshReleaseAuth(envOverrides = {}) {
  const saved = {};
  for (const [k, v] of Object.entries(envOverrides)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  delete require.cache[require.resolve(releaseAuthPath)];
  const mod = require(releaseAuthPath);
  const restore = () => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  return { mod, restore };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = http.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

function rawHttpRequest(port, reqPath, { method = 'GET', headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port, path: reqPath, method, headers },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8')
          });
        });
      }
    );
    req.on('error', reject);
    if (body !== null) req.write(body);
    req.end();
  });
}

async function waitForServer(port, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await rawHttpRequest(port, '/healthz');
      if (r.status === 200) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Server on port ${port} did not become ready within ${timeoutMs}ms`);
}

async function runWithServer(env, fn) {
  const port = await getFreePort();
  const child = spawn(process.execPath, ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(port), ...env },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let stderr = '';
  child.stderr.on('data', (d) => { stderr += d.toString(); });
  try {
    await waitForServer(port);
    return await fn(port);
  } finally {
    child.kill('SIGTERM');
    await new Promise((resolve) => {
      const t = setTimeout(() => { child.kill('SIGKILL'); resolve(); }, 2000);
      child.once('exit', () => { clearTimeout(t); resolve(); });
    });
    if (stderr && /Error|ReferenceError|SyntaxError/.test(stderr)) {
      console.error('server stderr:', stderr.trim());
    }
  }
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// --- SEC-01 ---
await test('SEC-01: server returns 503 when dist/ is missing and never exposes repo files', async () => {
  const missingDist = path.join(os.tmpdir(), `nonexistent_ekotone_dist_${Date.now()}`);
  await runWithServer({ STATIC_DIST_DIR: missingDist, PUBLIC_RELEASE_MODE: 'true' }, async (port) => {
    const envRes = await rawHttpRequest(port, '/.env');
    assert.equal(envRes.status, 403, `Expected 403 for /.env with missing dist/, got ${envRes.status}`);
    for (const p of ['/', '/package.json', '/server.js']) {
      const r = await rawHttpRequest(port, p);
      assert.equal(r.status, 503, `Expected 503 for ${p} with missing dist/, got ${r.status}`);
      assert.equal(r.headers['cache-control'], 'no-store', `Expected no-store on 503 for ${p}`);
      assert(!r.body.includes('"fursim"'), `Repo package.json leaked on ${p}`);
    }
  });
});

await test('SEC-01: server blocks dotfiles, encoded traversal, null bytes, and serves valid dist/', async () => {
  assert(fs.existsSync(path.join(ROOT, 'dist', 'index.html')), 'dist/index.html must exist for SEC-01 test');
  await runWithServer({ PUBLIC_RELEASE_MODE: 'true' }, async (port) => {
    assert.equal((await rawHttpRequest(port, '/healthz')).status, 200);
    assert.equal((await rawHttpRequest(port, '/')).status, 200);
    assert.equal((await rawHttpRequest(port, '/.env')).status, 403);
    assert.equal((await rawHttpRequest(port, '/.git/config')).status, 403);
    assert.equal((await rawHttpRequest(port, '/%2e%2e/package.json')).status, 403);
    assert.equal((await rawHttpRequest(port, '/..%2fserver.js')).status, 403);
    assert.equal((await rawHttpRequest(port, '/index.html%00.txt')).status, 400);
    const normTrav = await rawHttpRequest(port, '/../package.json');
    assert.equal(normTrav.status, 403, `Expected 403 for /../package.json, got ${normTrav.status}`);
    assert(!normTrav.body.includes('"fursim"'), 'Must not leak package.json via /../package.json');
  });
});

// --- SEC-02 ---
await test('SEC-02: getClientIp ignores spoofed X-Forwarded-For unless TRUST_PROXY=true and canonicalizes IPv4-mapped IPv6', async () => {
  const prevTrust = process.env.TRUST_PROXY;
  try {
    delete process.env.TRUST_PROXY;
    assert.equal(securityCore.canonicalizeIp('::ffff:127.0.0.1'), '127.0.0.1');
    assert.equal(
      securityCore.getClientIp({ socket: { remoteAddress: '::ffff:198.51.100.10' }, headers: { 'x-forwarded-for': '203.0.113.9' } }),
      '198.51.100.10'
    );
    const limiter = securityCore.createAuthRateLimiter({ windowMs: 60000, maxAttempts: 2 });
    const req1 = { socket: { remoteAddress: '198.51.100.10' }, headers: { 'x-forwarded-for': '1.1.1.1' } };
    const req2 = { socket: { remoteAddress: '::ffff:198.51.100.10' }, headers: { 'x-forwarded-for': '2.2.2.2' } };
    const req3 = { socket: { remoteAddress: '198.51.100.10' }, headers: { 'x-forwarded-for': '3.3.3.3' } };
    assert.equal(limiter(req1).allowed, true);
    assert.equal(limiter(req2).allowed, true);
    assert.equal(limiter(req3).allowed, false, 'Rotating X-Forwarded-For must not bypass rate limiter');

    process.env.TRUST_PROXY = 'true';
    delete process.env.TRUSTED_PROXY_IPS;
    assert.equal(
      securityCore.getClientIp({ socket: { remoteAddress: '10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } }),
      '10.0.0.1',
      'TRUST_PROXY=true with empty TRUSTED_PROXY_IPS must fail closed'
    );
    process.env.TRUSTED_PROXY_IPS = '10.0.0.2';
    assert.equal(
      securityCore.getClientIp({ socket: { remoteAddress: '10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } }),
      '10.0.0.1',
      'Unlisted proxy IP must not be trusted for X-Forwarded-For'
    );
    process.env.TRUSTED_PROXY_IPS = '10.0.0.1, ::ffff:10.0.0.5';
    assert.equal(
      securityCore.getClientIp({ socket: { remoteAddress: '::ffff:10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } }),
      '203.0.113.9'
    );
  } finally {
    if (prevTrust === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = prevTrust;
    delete process.env.TRUSTED_PROXY_IPS;
  }
});

// --- SEC-03 ---
await test('SEC-03: isBlockedPrivateHost blocks standard, IPv6, and obfuscated non-canonical hosts', async () => {
  const blocked = [
    'localhost', 'foo.localhost', '127.0.0.1', '127.0.0.1.', '127.1', '0x7f000001',
    '2130706433', '0177.0.0.1', '::1', '::ffff:7f00:1', '::ffff:127.0.0.1',
    '169.254.169.254', '10.0.0.1', '192.168.1.1', '172.16.0.1', '192.0.0.1',
    '192.0.2.1', '198.18.0.1', 'metadata.google.internal', 'fc00::1', 'fd12::1',
    'fe80::1%eth0', 'ff02::1', '0.0.0.0'
  ];
  for (const h of blocked) {
    assert.equal(securityCore.isBlockedPrivateHost(h), true, `Expected blocked host: ${h}`);
  }
  assert.equal(securityCore.isBlockedPrivateHost('93.184.216.34'), false);
  assert.equal(securityCore.isBlockedPrivateHost('example.com'), false);
});

await test('SEC-03: resolveAndValidateExternalHost and safeExternalFetch reject DNS rebinding and bad URLs', async () => {
  const mixed = await securityCore.resolveAndValidateExternalHost('rebind.example', async () => [
    { address: '93.184.216.34', family: 4 },
    { address: '127.0.0.1', family: 4 }
  ]);
  assert.equal(mixed.blocked, true);

  const failedDns = await securityCore.resolveAndValidateExternalHost('fail.example', async () => {
    throw new Error('ENOTFOUND');
  });
  assert.equal(failedDns.blocked, true);

  await assert.rejects(
    () => securityCore.safeExternalFetch('http://rebind.example/', {
      lookupFn: async () => [{ address: '127.0.0.1', family: 4 }]
    }),
    (err) => err && err.statusCode === 403
  );
  await assert.rejects(
    () => securityCore.safeExternalFetch('ftp://example.com/file'),
    (err) => err && err.statusCode === 400
  );
  await assert.rejects(
    () => securityCore.safeExternalFetch('http://user:pass@example.com/'),
    (err) => err && err.statusCode === 400
  );
  await assert.rejects(
    () => securityCore.safeExternalFetch('http://example.com:8080/'),
    (err) => err && err.statusCode === 400
  );
});

await test('SEC-03: POST /api/browser/fetch blocks obfuscated SSRF URLs over HTTP', async () => {
  await runWithServer({ PUBLIC_RELEASE_MODE: 'false' }, async (port) => {
    for (const target of ['http://127.0.0.1/', 'http://0x7f000001/', 'http://2130706433/', 'http://169.254.169.254/latest/meta-data/']) {
      const body = JSON.stringify({ url: target });
      const r = await rawHttpRequest(port, '/api/browser/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        body
      });
      assert.equal(r.status, 403, `Expected 403 for SSRF target ${target}, got ${r.status}`);
      assert(r.body.includes('wewnętrznych'), `Expected SSRF block message for ${target}, got ${r.body}`);
    }
  });
  await runWithServer({ PUBLIC_RELEASE_MODE: 'true' }, async (port) => {
    const body = JSON.stringify({ url: 'https://example.com/' });
    const r = await rawHttpRequest(port, '/api/browser/fetch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      body
    });
    assert.equal(r.status, 403, `Expected 403 in PUBLIC_RELEASE_MODE=true, got ${r.status}`);
  });
});

// --- SEC-04 ---
await test('SEC-04: claimFirstRunSecret fails closed on public mode, non-loopback, and preset ADMIN_UNLOCK_SECRET', async () => {
  {
    const { mod, restore } = loadFreshReleaseAuth({ PUBLIC_RELEASE_MODE: 'true', ADMIN_UNLOCK_SECRET: undefined });
    try {
      const st = mod.getReleaseStatus({});
      assert.equal(st.needsFirstRunClaim, false);
      const r = mod.claimFirstRunSecret('secret123', { isLocalRequest: true });
      assert.equal(r.ok, false);
      assert.equal(r.statusCode, 403);
    } finally { restore(); }
  }
  {
    const { mod, restore } = loadFreshReleaseAuth({ PUBLIC_RELEASE_MODE: 'false', ADMIN_UNLOCK_SECRET: undefined });
    try {
      const st = mod.getReleaseStatus({});
      assert.equal(st.needsFirstRunClaim, true);
      const remote = mod.claimFirstRunSecret('secret123', { isLocalRequest: false });
      assert.equal(remote.ok, false);
      assert.equal(remote.statusCode, 403);
      const local = mod.claimFirstRunSecret('secret123', { isLocalRequest: true });
      assert.equal(local.ok, true);
      assert.equal(mod.verifySecretInput('wrong123').ok, false);
      assert.equal(mod.verifySecretInput('secret123').ok, true);
    } finally { restore(); }
  }
  {
    const { mod, restore } = loadFreshReleaseAuth({ PUBLIC_RELEASE_MODE: 'false', ADMIN_UNLOCK_SECRET: 'env-secret-999' });
    try {
      const r = mod.claimFirstRunSecret('other123', { isLocalRequest: true });
      assert.equal(r.ok, false);
      assert.equal(r.statusCode, 403);
      assert.equal(mod.verifySecretInput('wrong123').ok, false);
      assert.equal(mod.verifySecretInput('env-secret-999').ok, true);
    } finally { restore(); }
  }
});

await test('SEC-04: HTTP POST /api/release/claim returns 403 in PUBLIC_RELEASE_MODE=true', async () => {
  await runWithServer({ PUBLIC_RELEASE_MODE: 'true', ADMIN_UNLOCK_SECRET: '' }, async (port) => {
    const body = JSON.stringify({ secret: 'attacker123' });
    const r = await rawHttpRequest(port, '/api/release/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      body
    });
    assert.equal(r.status, 403, `Expected 403 from /api/release/claim in public mode, got ${r.status}`);
    const st = await rawHttpRequest(port, '/api/release/status');
    assert.equal(st.status, 200);
    const parsed = JSON.parse(st.body);
    assert.equal(parsed.needsFirstRunClaim, false);
  });
});

// --- SHOP-01 ---
await test('SHOP-01: licenseCheckoutModal is fail-closed BLOCKED without fake payment data or PAID certificate', async () => {
  const { getCheckoutVerificationStatus } = await import('../src/shop/licenseCheckoutModal.js');
  const st = getCheckoutVerificationStatus();
  assert.equal(st.status, 'BLOCKED');
  assert.equal(st.paymentVerified, false);
  assert.equal(st.canIssuePaidCertificate, false);
  assert.equal(st.contactEmail, 'znakhumbledrummer@gmail.com');

  const src = fs.readFileSync(path.join(ROOT, 'src/shop/licenseCheckoutModal.js'), 'utf8');
  for (const forbidden of [
    'AUTHORIZED & PAID',
    'buy.stripe.com',
    'PL 00 1020',
    '+48 500 000 000',
    '0x71C',
    '/api/license/download-package',
    '/api/license/checkout'
  ]) {
    assert(!src.includes(forbidden), `Forbidden fake checkout artifact still present: ${forbidden}`);
  }
});

// --- ZNAK-01 ---
await test('ZNAK-01: superConsciousnessKernel uses honest null metrics and epistemic verification', async () => {
  const { superConsciousnessKernel } = await import('../src/ai/superConsciousnessKernel.js');
  const snap = superConsciousnessKernel.getSnapshot();
  assert.equal(snap.metrics.lastEfficiencyPct, null);
  assert.equal(snap.metrics.lastUtilityJ, null);
  assert.equal(snap.metrics.lastLatencyMs, null);
  assert.equal(snap.metrics.lastTokenSavingsPct, null);

  const geminiClaim = superConsciousnessKernel.verifyExecutionEvidence({
    replyText: 'To jest bardzo długa niezweryfikowana odpowiedź modelu Gemini bez wykonania lokalnej akcji.',
    controlResult: null,
    knowledge: null,
    usedOnlineGemini: true
  });
  assert.equal(geminiClaim.verified, false);
  assert.equal(geminiClaim.epistemicStatus, 'CLAIMED');
  assert.equal(geminiClaim.modelClaim, true);

  const empty = superConsciousnessKernel.verifyExecutionEvidence({ replyText: '' });
  assert.equal(empty.verified, false);
  assert.equal(empty.epistemicStatus, 'UNKNOWN');

  const executed = superConsciousnessKernel.verifyExecutionEvidence({
    replyText: 'Wykonano obrót 3D.',
    controlResult: { triggered: true, action: 'salto' }
  });
  assert.equal(executed.verified, true);
  assert.equal(executed.epistemicStatus, 'EXECUTED_RESULT');

  superConsciousnessKernel.setVerbosity('one_line');
  const unverifiedLine = superConsciousnessKernel.formatResponseByVerbosity('Tekst testowy. Drugie zdanie.', { verified: false });
  assert(unverifiedLine.includes('[Niezweryfikowano]'), `Expected [Niezweryfikowano], got: ${unverifiedLine}`);
  const verifiedLine = superConsciousnessKernel.formatResponseByVerbosity('Tekst testowy. Drugie zdanie.', { verified: true });
  assert(verifiedLine.includes('[Zweryfikowano]'), `Expected [Zweryfikowano], got: ${verifiedLine}`);
});

await test('ZNAK-01: agentCoordinator removes fake 100% consistency and fake Sentinel signature confirmation', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'src/ai/agentCoordinator.js'), 'utf8');
  assert(!src.includes('wynosi 100%'), 'Fake 100% consistency fallback must be removed');
  assert(!src.includes('Podpis cyfrowy nienaruszony'), 'Fake Sentinel signature claim must be removed');
  assert(src.includes("status = 'unverified'"), 'Sentinel stage must mark unverified status');
  assert(src.includes("epistemicStatus = 'UNKNOWN'"), 'Unverified/error stages must record UNKNOWN epistemicStatus');
});

// --- ROUND 2: ADD-01, ADD-03, ADD-04, ADD-05, ADD-06, ADD-13, ADD-14, ADD-16 ---
await test('ADD-04 & ADD-05: Gemini/AI endpoints enforce auth (403), Cache-Control: no-store, and rate limiting (429)', async () => {
  await runWithServer({ PUBLIC_RELEASE_MODE: 'true', GEMINI_API_KEY: '' }, async (port) => {
    for (const ep of ['/api/gemini/chat', '/api/gemini/agent', '/api/browser/extract']) {
      const body = JSON.stringify({ message: 'ping' });
      const r = await rawHttpRequest(port, ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        body
      });
      assert.equal(r.status, 403, `Expected 403 for ${ep} in public mode, got ${r.status}`);
      assert.equal(r.headers['cache-control'], 'no-store', `Expected no-store for ${ep}`);
    }
    const kbBad = await rawHttpRequest(port, '/api/knowledge/pl?q=');
    assert.equal(kbBad.status, 400);
    assert.equal(kbBad.headers['cache-control'], 'no-store');
  });

  await runWithServer({ PUBLIC_RELEASE_MODE: 'false', REQUIRE_AUTH_FOR_AI: 'true', GEMINI_API_KEY: '' }, async (port) => {
    const body = JSON.stringify({ message: 'ping' });
    const r = await rawHttpRequest(port, '/api/gemini/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
      body
    });
    assert.equal(r.status, 403, `Expected 403 with REQUIRE_AUTH_FOR_AI=true, got ${r.status}`);
  });

  await runWithServer({ PUBLIC_RELEASE_MODE: 'false', REQUIRE_AUTH_FOR_AI: 'false', GEMINI_API_KEY: '' }, async (port) => {
    const body = JSON.stringify({ message: 'ping' });
    let hit429 = false;
    for (let i = 0; i < 25; i += 1) {
      const r = await rawHttpRequest(port, '/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
        body
      });
      if (i === 0) assert.equal(r.status, 503, `Expected 503 when GEMINI_API_KEY unset, got ${r.status}`);
      if (r.status === 429) {
        assert(r.headers['retry-after'], 'Expected Retry-After header on 429');
        assert.equal(r.headers['cache-control'], 'no-store');
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, 'Expected 429 rate limit after exceeding API_MAX_ATTEMPTS');
  });
});

await test('ADD-03, ADD-06, ADD-13, ADD-16: config hygiene verified on disk', async () => {
  const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
  const viteSrc = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  const publishSrc = fs.readFileSync(path.join(ROOT, 'scripts/publish-github.sh'), 'utf8');
  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');

  assert(!serverSrc.includes('rawHtmlSnippet'), 'rawHtmlSnippet must be removed from server.js');
  assert(!viteSrc.includes('rawHtmlSnippet'), 'rawHtmlSnippet must be removed from vite.config.ts');
  assert(!viteSrc.includes('allowedHosts: true'), 'allowedHosts: true must be removed from vite.config.ts');
  assert(viteSrc.includes('VITE_ALLOWED_HOSTS'), 'vite.config.ts must read VITE_ALLOWED_HOSTS');
  const nonCommentPublishLines = publishSrc.split(/\r?\n/).filter((l) => !l.trim().startsWith('#') && !/^\s*echo\b/.test(l)).join('\n');
  assert(!/\bgit\s+add\s+-A\b/.test(nonCommentPublishLines), 'scripts/publish-github.sh must not run git add -A');
  assert(publishSrc.includes('scripts/check-secrets.mjs'), 'scripts/publish-github.sh must invoke check-secrets.mjs');
  assert(envExample.includes('SESSION_SIGNING_SECRET='), '.env.example must document SESSION_SIGNING_SECRET=');
});

await test('ADD-01: storeUI and persistentTerminalOverlay escape dynamic XSS sinks', async () => {
  const storeSrc = fs.readFileSync(path.join(ROOT, 'src/shop/storeUI.js'), 'utf8');
  assert(storeSrc.includes('${escHtml(user.name)}'));
  assert(storeSrc.includes('${escHtml(user.email)}'));
  assert(storeSrc.includes('${escHtml(ord.orderId)}'));
  const overlaySrc = fs.readFileSync(path.join(ROOT, 'src/ai/persistentTerminalOverlay.js'), 'utf8');
  assert(overlaySrc.includes('${escapeHtml(card.tokenName)}'));
  assert(overlaySrc.includes('${escapeHtml(card.creatorAddress)}'));
  assert(overlaySrc.includes('${escapeHtml(card.signature)}'));
});

await test('ADD-14 & LIC-01: valid CycloneDX SBOM and THIRD_PARTY_NOTICES.md present', async () => {
  const sbom = JSON.parse(fs.readFileSync(path.join(ROOT, 'sbom.json'), 'utf8'));
  assert.equal(sbom.bomFormat, 'CycloneDX');
  assert.equal(sbom.specVersion, '1.5');
  assert(Array.isArray(sbom.components) && sbom.components.length >= 400, 'SBOM must list resolved dependencies');
  const notices = fs.readFileSync(path.join(ROOT, 'THIRD_PARTY_NOTICES.md'), 'utf8');
  assert(notices.includes('LGPL-3.0-or-later'));
  assert(notices.includes('MPL-2.0'));
  assert(notices.includes('Apache-2.0'));
});

console.log(`\nALL ${passed} SECURITY AUDIT REGRESSION TESTS PASSED`);
