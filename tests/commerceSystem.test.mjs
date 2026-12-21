import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const securityCore = require(path.join(ROOT, 'securityMiddlewareCore.cjs'));
const releaseAuthPath = path.join(ROOT, 'releaseAuthCore.cjs');
const commerceStorePath = path.join(ROOT, 'commerceStore.cjs');
const commerceConfig = require(path.join(ROOT, 'commerceConfig.cjs'));

function randomHex(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function loadFresh(modPath, envOverrides = {}) {
  const saved = {};
  for (const [k, v] of Object.entries(envOverrides)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  delete require.cache[require.resolve(releaseAuthPath)];
  delete require.cache[require.resolve(commerceStorePath)];
  const mod = require(modPath);
  const restore = () => {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    delete require.cache[require.resolve(releaseAuthPath)];
    delete require.cache[require.resolve(commerceStorePath)];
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

function httpJson(port, reqPath, { method = 'GET', headers = {}, bodyObj = null } = {}) {
  const body = bodyObj === null ? null : JSON.stringify(bodyObj);
  const finalHeaders = { ...headers };
  if (body !== null) {
    finalHeaders['Content-Type'] = 'application/json';
    finalHeaders['Content-Length'] = Buffer.byteLength(body);
  }
  return new Promise((resolve, reject) => {
    const req = http.request(
      { hostname: '127.0.0.1', port, path: reqPath, method, headers: finalHeaders },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try { json = JSON.parse(text); } catch {}
          resolve({ status: res.statusCode || 0, headers: res.headers, text, json });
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
      const r = await httpJson(port, '/healthz');
      if (r.status === 200) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Server did not start on port ${port}`);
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
    if (stderr && /ReferenceError|SyntaxError/.test(stderr)) {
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

const tempStoreDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ekotone_commerce_test_'));
const tempStoreFile = path.join(tempStoreDir, 'store.json');

try {
  await test('ENV-01: SESSION_SIGNING_SECRET missing/empty/short fails closed in public mode', async () => {
    for (const val of [undefined, '', '   ', 'too-short-secret']) {
      const { mod, restore } = loadFresh(releaseAuthPath, {
        PUBLIC_RELEASE_MODE: 'true',
        SESSION_SIGNING_SECRET: val
      });
      try {
        const cfg = mod.getSessionSigningConfigStatus();
        assert.equal(cfg.configured, false);
        assert.equal(cfg.available, false);
        const tok = mod.issueOwnerBearerToken('env_secret');
        assert.equal(tok.ok, false);
        assert.equal(tok.statusCode, 503);
        const sig = mod.signReleaseManifestPayload({ edition: 'test' });
        assert.equal(sig.ok, false);
        assert.equal(sig.statusCode, 503);
      } finally {
        restore();
      }
    }
  });

  await test('ENV-02: SESSION_SIGNING_SECRET valid signs/verifies; wrong secret or restart invalidates token', async () => {
    const secretA = randomHex(32);
    const secretB = randomHex(32);
    let issuedToken;
    {
      const { mod, restore } = loadFresh(releaseAuthPath, {
        PUBLIC_RELEASE_MODE: 'true',
        SESSION_SIGNING_SECRET: secretA
      });
      try {
        const cfg = mod.getSessionSigningConfigStatus();
        assert.equal(cfg.configured, true);
        assert.equal(cfg.available, true);
        assert.equal(cfg.ephemeral, false);
        const issued = mod.issueOwnerBearerToken('env_secret');
        assert.equal(issued.ok, true);
        issuedToken = issued.token;
        assert.equal(mod.verifyOwnerBearerToken(issuedToken).valid, true);
        const parts = issuedToken.split('.');
        const tamperedSig = parts[1].endsWith('0') ? `${parts[1].slice(0, -1)}1` : `${parts[1].slice(0, -1)}0`;
        assert.equal(mod.verifyOwnerBearerToken(`${parts[0]}.${tamperedSig}`).valid, false);
      } finally {
        restore();
      }
    }
    // Simulated restart with different secret invalidates previous token
    {
      const { mod, restore } = loadFresh(releaseAuthPath, {
        PUBLIC_RELEASE_MODE: 'true',
        SESSION_SIGNING_SECRET: secretB
      });
      try {
        assert.equal(mod.verifyOwnerBearerToken(issuedToken).valid, false);
      } finally {
        restore();
      }
    }
  });

  await test('ENV-03: TRUST_PROXY enforces TRUSTED_PROXY_IPS allowlist strictly', async () => {
    const prevTrust = process.env.TRUST_PROXY;
    const prevList = process.env.TRUSTED_PROXY_IPS;
    try {
      delete process.env.TRUST_PROXY;
      delete process.env.TRUSTED_PROXY_IPS;
      assert.equal(
        securityCore.getClientIp({ socket: { remoteAddress: '10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.5' } }),
        '10.0.0.1'
      );
      process.env.TRUST_PROXY = 'true';
      assert.equal(
        securityCore.getClientIp({ socket: { remoteAddress: '10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.5' } }),
        '10.0.0.1'
      );
      process.env.TRUSTED_PROXY_IPS = '10.0.0.99';
      assert.equal(
        securityCore.getClientIp({ socket: { remoteAddress: '10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.5' } }),
        '10.0.0.1'
      );
      process.env.TRUSTED_PROXY_IPS = '10.0.0.1';
      assert.equal(
        securityCore.getClientIp({ socket: { remoteAddress: '::ffff:10.0.0.1' }, headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' } }),
        '203.0.113.5'
      );
    } finally {
      if (prevTrust === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = prevTrust;
      if (prevList === undefined) delete process.env.TRUSTED_PROXY_IPS;
      else process.env.TRUSTED_PROXY_IPS = prevList;
    }
  });

  await test('ENV-04: REQUIRE_AUTH_FOR_AI defaults to fail-closed even when PUBLIC_RELEASE_MODE=false', async () => {
    const ownerSecret = randomHex(16);
    const signSecret = randomHex(32);
    await runWithServer(
      {
        PUBLIC_RELEASE_MODE: 'false',
        REQUIRE_AUTH_FOR_AI: '',
        ADMIN_UNLOCK_SECRET: ownerSecret,
        SESSION_SIGNING_SECRET: signSecret,
        GEMINI_API_KEY: ''
      },
      async (port) => {
        const anon = await httpJson(port, '/api/gemini/chat', {
          method: 'POST',
          bodyObj: { message: 'hello' }
        });
        assert.equal(anon.status, 403, `Expected 403 for anonymous AI call when REQUIRE_AUTH_FOR_AI unset, got ${anon.status}`);

        const unlock = await httpJson(port, '/api/release/unlock', {
          method: 'POST',
          bodyObj: { secret: ownerSecret }
        });
        assert.equal(unlock.status, 200);
        const authed = await httpJson(port, '/api/gemini/chat', {
          method: 'POST',
          headers: { Authorization: `Bearer ${unlock.json.token}` },
          bodyObj: { message: 'hello' }
        });
        assert.equal(authed.status, 503, `Expected 503 (missing GEMINI_API_KEY) for authenticated owner, got ${authed.status}`);
      }
    );
  });

  await test('ENV-05: parseAllowedHosts strips wildcards and vite.config.ts uses it', async () => {
    assert.deepEqual(securityCore.parseAllowedHosts(undefined), ['localhost', '127.0.0.1']);
    assert.deepEqual(securityCore.parseAllowedHosts('*, true, *.evil.com'), ['localhost', '127.0.0.1']);
    assert.deepEqual(
      securityCore.parseAllowedHosts('localhost, 127.0.0.1, *.run.app, *, shop.example.com'),
      ['localhost', '127.0.0.1', 'shop.example.com']
    );
    const viteSrc = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
    assert(viteSrc.includes('parseAllowedHosts(process.env.VITE_ALLOWED_HOSTS)'));
    assert(viteSrc.includes('loadLocalEnvFiles'));
    assert(!viteSrc.includes("'.run.app'"));
  });

  await test('ENV-06: envLoader preserves existing secrets/vars and server.js reads local .env config', async () => {
    const envLoader = require(path.join(ROOT, 'envLoader.cjs'));
    const envFileTmp = path.join(tempStoreDir, 'test.env');
    const apiKeyEnvName = ['GEMINI', 'API', 'KEY'].join('_');
    const fakePreexistingKey = `test-pres-${randomHex(8)}`;
    const fakeEnvFileKey = `test-env-${randomHex(8)}`;
    fs.writeFileSync(
      envFileTmp,
      `${apiKeyEnvName}=${fakeEnvFileKey}\nREQUIRE_AUTH_FOR_AI=true\nTRUST_PROXY=false\nVITE_ALLOWED_HOSTS=localhost,127.0.0.1,ais-dev-umgi3m5brhq6djj6gax5cn-467326284566.europe-west2.run.app\n`,
      'utf8'
    );
    const prevGem = process.env[apiKeyEnvName];
    const prevAi = process.env.REQUIRE_AUTH_FOR_AI;
    const prevTrust = process.env.TRUST_PROXY;
    const prevHosts = process.env.VITE_ALLOWED_HOSTS;
    const prevEnvPath = process.env.ENV_FILE_PATH;
    try {
      process.env[apiKeyEnvName] = fakePreexistingKey;
      delete process.env.REQUIRE_AUTH_FOR_AI;
      delete process.env.TRUST_PROXY;
      delete process.env.VITE_ALLOWED_HOSTS;
      process.env.ENV_FILE_PATH = envFileTmp;

      envLoader.loadLocalEnvFiles();
      assert.equal(process.env[apiKeyEnvName], fakePreexistingKey, 'Existing secret must be preserved');
      assert.equal(process.env.REQUIRE_AUTH_FOR_AI, 'true');
      assert.equal(process.env.TRUST_PROXY, 'false');
      assert.deepEqual(
        securityCore.parseAllowedHosts(process.env.VITE_ALLOWED_HOSTS),
        ['localhost', '127.0.0.1', 'ais-dev-umgi3m5brhq6djj6gax5cn-467326284566.europe-west2.run.app']
      );
    } finally {
      if (prevGem === undefined) delete process.env[apiKeyEnvName];
      else process.env[apiKeyEnvName] = prevGem;
      if (prevAi === undefined) delete process.env.REQUIRE_AUTH_FOR_AI;
      else process.env.REQUIRE_AUTH_FOR_AI = prevAi;
      if (prevTrust === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = prevTrust;
      if (prevHosts === undefined) delete process.env.VITE_ALLOWED_HOSTS;
      else process.env.VITE_ALLOWED_HOSTS = prevHosts;
      if (prevEnvPath === undefined) delete process.env.ENV_FILE_PATH;
      else process.env.ENV_FILE_PATH = prevEnvPath;
    }

    // Boot server.js reading actual project .env (without overriding REQUIRE_AUTH_FOR_AI/TRUST_PROXY/PUBLIC_SALES_ENABLED)
    await runWithServer({}, async (port) => {
      const st = await httpJson(port, '/api/release/status');
      assert.equal(st.status, 200);
      assert.equal(st.json.publicReleaseMode, true);
      assert.equal(st.json.requireAuthForAi, true);
      assert.equal(st.json.trustProxy, false);

      const cat = await httpJson(port, '/api/commerce/catalog');
      assert.equal(cat.status, 200);
      assert.equal(cat.json.publicSalesEnabled, false);

      const aiBlocked = await httpJson(port, '/api/gemini/chat', {
        method: 'POST',
        bodyObj: { message: 'ping' }
      });
      assert.equal(aiBlocked.status, 403);
    });
  });

  await test('COMMERCE-01: public sales disabled by default and catalog leaks no bank details', async () => {
    await runWithServer(
      {
        PUBLIC_RELEASE_MODE: 'true',
        PUBLIC_SALES_ENABLED: 'false',
        COMMERCE_LOCAL_MODE: 'false',
        BANK_BENEFICIARY_NAME: 'Test Owner',
        BANK_IBAN: 'PL00000000000000000000000000'
      },
      async (port) => {
        const cat = await httpJson(port, '/api/commerce/catalog');
        assert.equal(cat.status, 200);
        assert.equal(cat.json.publicSalesEnabled, false);
        assert.equal(cat.json.ordersAcceptedNow, false);
        assert(!cat.text.includes('PL00000000000000000000000000'), 'Catalog must never leak IBAN');
        assert(!cat.text.includes('Test Owner'), 'Catalog must never leak beneficiary name');

        const ord = await httpJson(port, '/api/commerce/orders', {
          method: 'POST',
          bodyObj: {
            tierId: 'PERSONAL',
            billingCycle: 'perpetual',
            customerEmail: 'alice@example.com',
            customerName: 'Alice Test',
            acceptedTermsVersion: commerceConfig.TERMS_VERSION
          }
        });
        assert.equal(ord.status, 403);
      }
    );
  });

  await test('COMMERCE-02: full end-to-end order, bank verification, anti-replay, RBAC, isolation, expiry, refund', async () => {
    const ownerSecret = randomHex(16);
    const signSecret = randomHex(32);

    await runWithServer(
      {
        PUBLIC_RELEASE_MODE: 'false',
        PUBLIC_SALES_ENABLED: 'false',
        COMMERCE_LOCAL_MODE: 'true',
        ADMIN_UNLOCK_SECRET: ownerSecret,
        SESSION_SIGNING_SECRET: signSecret,
        COMMERCE_DATA_PATH: tempStoreFile,
        OWNER_CONFIG_PATH: path.join(tempStoreDir, 'owner-config-c2.json')
      },
      async (port) => {
        // Enterprise cannot be auto-ordered
        const ent = await httpJson(port, '/api/commerce/orders', {
          method: 'POST',
          bodyObj: {
            tierId: 'ENTERPRISE',
            billingCycle: 'annual',
            customerEmail: 'corp@example.com',
            customerName: 'Corp Sp. z o.o.',
            acceptedTermsVersion: commerceConfig.TERMS_VERSION
          }
        });
        assert.equal(ent.status, 400);

        // Client tries to tamper with status, amountMinor, and currency
        const aliceOrderRes = await httpJson(port, '/api/commerce/orders', {
          method: 'POST',
          bodyObj: {
            tierId: 'PROFESSIONAL',
            billingCycle: 'perpetual',
            customerEmail: 'alice@example.com',
            customerName: 'Alice Studio',
            acceptedTermsVersion: commerceConfig.TERMS_VERSION,
            acceptDigitalImmediateConsent: true,
            status: 'PAID',
            amountMinor: 1,
            currency: 'USD'
          }
        });
        assert.equal(aliceOrderRes.status, 201);
        const aliceOrder = aliceOrderRes.json.order;
        const aliceToken = aliceOrderRes.json.customerToken;
        assert.equal(aliceOrder.status, 'PENDING_PAYMENT');
        assert.equal(aliceOrder.amountMinor, 69900);
        assert.equal(aliceOrder.currency, 'PLN');
        assert.equal(aliceOrder.paymentInstructions.status, 'BANK_CONFIG_REQUIRED');
        assert(aliceToken);

        // Second customer Bob
        const bobOrderRes = await httpJson(port, '/api/commerce/orders', {
          method: 'POST',
          bodyObj: {
            tierId: 'PERSONAL',
            billingCycle: 'perpetual',
            customerEmail: 'bob@example.com',
            customerName: 'Bob Hobby',
            acceptedTermsVersion: commerceConfig.TERMS_VERSION
          }
        });
        assert.equal(bobOrderRes.status, 201);
        const bobOrder = bobOrderRes.json.order;
        const bobToken = bobOrderRes.json.customerToken;

        // Cross-customer review blocked (Bob cannot submit review on Alice's order)
        const crossRev = await httpJson(port, `/api/commerce/orders/${aliceOrder.orderId}/payment-review`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${bobToken}` },
          bodyObj: { customerNote: 'spoof' }
        });
        assert.equal(crossRev.status, 403);

        // Alice submits payment review -> PAYMENT_REVIEW (never PAID)
        const rev = await httpJson(port, `/api/commerce/orders/${aliceOrder.orderId}/payment-review`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { customerNote: 'Przelew wysłany.' }
        });
        assert.equal(rev.status, 200);
        assert.equal(rev.json.order.status, 'PAYMENT_REVIEW');

        // Unauthorized admin blocked (403)
        const unauthAdmin = await httpJson(port, '/api/commerce/admin/overview');
        assert.equal(unauthAdmin.status, 403);
        const custAsAdmin = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/confirm-payment`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { receivedAmountMinor: 69900, currency: 'PLN', bankReference: 'BANK-REF-0001' }
        });
        assert.equal(custAsAdmin.status, 403);

        // Owner login
        const ownerUnlock = await httpJson(port, '/api/release/unlock', {
          method: 'POST',
          bodyObj: { secret: ownerSecret }
        });
        assert.equal(ownerUnlock.status, 200);
        const ownerToken = ownerUnlock.json.token;

        // Wrong amount blocks issuance
        const badAmt = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/confirm-payment`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { receivedAmountMinor: 100, currency: 'PLN', bankReference: 'BANK-REF-BAD-AMT' }
        });
        assert.equal(badAmt.status, 400);

        // Wrong currency blocks issuance
        const badCur = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/confirm-payment`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { receivedAmountMinor: 69900, currency: 'EUR', bankReference: 'BANK-REF-BAD-CUR' }
        });
        assert.equal(badCur.status, 400);

        // Correct payment issues single license -> DOWNLOAD_AVAILABLE
        const okPay = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/confirm-payment`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { receivedAmountMinor: 69900, currency: 'PLN', bankReference: 'BANK-REF-ALICE-001' }
        });
        assert.equal(okPay.status, 200);
        assert.equal(okPay.json.order.status, 'DOWNLOAD_AVAILABLE');
        const licenseId = okPay.json.license.licenseId;
        assert(licenseId);

        // Idempotent repeat on same order + same ref returns same license
        const repeat = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/confirm-payment`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { receivedAmountMinor: 69900, currency: 'PLN', bankReference: 'BANK-REF-ALICE-001' }
        });
        assert.equal(repeat.status, 200);
        assert.equal(repeat.json.idempotent, true);
        assert.equal(repeat.json.license.licenseId, licenseId);

        // Replay bankReference on Bob's order blocked (409)
        const replay = await httpJson(port, `/api/commerce/admin/orders/${bobOrder.orderId}/confirm-payment`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { receivedAmountMinor: 19900, currency: 'PLN', bankReference: 'BANK-REF-ALICE-001' }
        });
        assert.equal(replay.status, 409);

        // Customer account isolation: Bob sees only Bob's orders, 0 licenses
        const bobAcct = await httpJson(port, '/api/commerce/account', {
          headers: { Authorization: `Bearer ${bobToken}` }
        });
        assert.equal(bobAcct.status, 200);
        assert.equal(bobAcct.json.orders.length, 1);
        assert.equal(bobAcct.json.orders[0].orderId, bobOrder.orderId);
        assert.equal(bobAcct.json.licenses.length, 0);

        // Bob cannot request download token for Alice's license
        const crossDl = await httpJson(port, '/api/commerce/downloads/token', {
          method: 'POST',
          headers: { Authorization: `Bearer ${bobToken}` },
          bodyObj: { licenseId }
        });
        assert.equal(crossDl.status, 403);

        // Alice generates download token & downloads signed manifest
        const aliceDlTok = await httpJson(port, '/api/commerce/downloads/token', {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { licenseId }
        });
        assert.equal(aliceDlTok.status, 200);
        assert.equal(aliceDlTok.json.artifactStatus, 'SPEC_ONLY_NO_INSTALLER');
        assert.equal(aliceDlTok.json.availableBinary, false);

        const dlRes = await httpJson(port, aliceDlTok.json.downloadUrl);
        assert.equal(dlRes.status, 200);
        assert(dlRes.headers['x-ekotone-manifest-sha256']);
        assert.equal(dlRes.json.licenseId, licenseId);

        // Device activation limit (PROFESSIONAL = 2 devices) + transfer
        assert.equal((await httpJson(port, `/api/commerce/licenses/${licenseId}/activate-device`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { deviceId: 'dev-0001', deviceLabel: 'Desktop' }
        })).status, 200);
        assert.equal((await httpJson(port, `/api/commerce/licenses/${licenseId}/activate-device`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { deviceId: 'dev-0002', deviceLabel: 'Laptop' }
        })).status, 200);
        assert.equal((await httpJson(port, `/api/commerce/licenses/${licenseId}/activate-device`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { deviceId: 'dev-0003', deviceLabel: 'Extra' }
        })).status, 409);
        assert.equal((await httpJson(port, `/api/commerce/licenses/${licenseId}/transfer-device`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${aliceToken}` },
          bodyObj: { oldDeviceId: 'dev-0002', newDeviceId: 'dev-0003', newDeviceLabel: 'New Laptop' }
        })).status, 200);

        // Refund pending -> refunded immediately blocks even previously issued unexpired download token
        const refPend = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/refund`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { action: 'request', reason: 'Zwrot klienta' }
        });
        assert.equal(refPend.status, 200);
        assert.equal(refPend.json.order.status, 'REFUND_PENDING');
        assert.equal((await httpJson(port, aliceDlTok.json.downloadUrl)).status, 403);

        const refDone = await httpJson(port, `/api/commerce/admin/orders/${aliceOrder.orderId}/refund`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { action: 'complete', reason: 'Przelew zwrotny zaksięgowany' }
        });
        assert.equal(refDone.status, 200);
        assert.equal(refDone.json.order.status, 'REFUNDED');
        assert.equal(refDone.json.license.status, 'REVOKED');
        assert.equal((await httpJson(port, aliceDlTok.json.downloadUrl)).status, 403);

        // Cannot reactivate a REVOKED license
        const react = await httpJson(port, `/api/commerce/admin/licenses/${licenseId}/status`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { status: 'ACTIVE' }
        });
        assert.equal(react.status, 409);
      }
    );
  });

  await test('COMMERCE-03: expired download token returns 410 Gone', async () => {
    const signSecret = randomHex(32);
    const expiredStore = path.join(tempStoreDir, 'expired_store.json');
    const { mod, restore } = loadFresh(commerceStorePath, {
      PUBLIC_RELEASE_MODE: 'true',
      SESSION_SIGNING_SECRET: signSecret,
      COMMERCE_DATA_PATH: expiredStore
    });
    try {
      const ord = mod.createOrder({
        tierId: 'PERSONAL',
        billingCycle: 'perpetual',
        customerEmail: 'exp@example.com',
        customerName: 'Expiry User',
        acceptedTermsVersion: commerceConfig.TERMS_VERSION
      });
      const paid = mod.confirmPaymentAndIssueLicense({
        orderId: ord.order.orderId,
        receivedAmountMinor: 19900,
        currency: 'PLN',
        bankReference: 'BANK-REF-EXP-001',
        adminActor: 'test'
      });
      const tok = mod.issueDownloadToken({
        licenseId: paid.license.licenseId,
        customerEmail: 'exp@example.com',
        ttlMs: 1
      });
      assert.equal(tok.ok, true);
      await new Promise((r) => setTimeout(r, 25));
      const resolved = mod.verifyAndResolveDownload(tok.token);
      assert.equal(resolved.ok, false);
      assert.equal(resolved.statusCode, 410);
    } finally {
      restore();
    }
  });

  await test('OWNER-SETUP-01: RBAC, IBAN MOD-97 check, catalog non-leakage, seller setup, pricing approval, email outbox', async () => {
    const ownerSecret = randomHex(16);
    const signSecret = randomHex(32);
    const ownerCfgFile = path.join(tempStoreDir, 'owner-config-setup.json');
    const storeFile = path.join(tempStoreDir, 'store-setup.json');

    await runWithServer(
      {
        PUBLIC_RELEASE_MODE: 'false',
        PUBLIC_SALES_ENABLED: 'false',
        COMMERCE_LOCAL_MODE: 'true',
        ADMIN_UNLOCK_SECRET: ownerSecret,
        SESSION_SIGNING_SECRET: signSecret,
        COMMERCE_DATA_PATH: storeFile,
        OWNER_CONFIG_PATH: ownerCfgFile
      },
      async (port) => {
        // Unauthorized owner setup & outbox blocked
        assert.equal((await httpJson(port, '/api/commerce/admin/owner-setup')).status, 403);
        assert.equal((await httpJson(port, '/api/commerce/admin/outbox')).status, 403);
        assert.equal((await httpJson(port, '/api/commerce/admin/owner-setup/bank', {
          method: 'POST',
          bodyObj: { beneficiaryName: 'Bad', iban: 'DE89370400440532013000', currency: 'PLN' }
        })).status, 403);

        const ownerUnlock = await httpJson(port, '/api/release/unlock', {
          method: 'POST',
          bodyObj: { secret: ownerSecret }
        });
        assert.equal(ownerUnlock.status, 200);
        const ownerToken = ownerUnlock.json.token;

        // Initial overview has missing fields & DRAFT pricing
        const init = await httpJson(port, '/api/commerce/admin/owner-setup', {
          headers: { Authorization: `Bearer ${ownerToken}` }
        });
        assert.equal(init.status, 200);
        assert.equal(init.json.pricing.status, 'DRAFT');
        assert(init.json.readiness.missingCount >= 5);

        // Bad IBAN checksum rejected (400)
        const badIban = await httpJson(port, '/api/commerce/admin/owner-setup/bank', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { beneficiaryName: 'Test Entity', iban: 'DE00370400440532013000', currency: 'PLN' }
        });
        assert.equal(badIban.status, 400);

        // Valid ISO 13616 sample test IBAN accepted
        const okIban = await httpJson(port, '/api/commerce/admin/owner-setup/bank', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { beneficiaryName: 'Test Entity', iban: 'DE89 3704 0044 0532 0130 00', swift: 'COBADEFFXXX', currency: 'PLN' }
        });
        assert.equal(okIban.status, 200);
        assert(okIban.json.bank.ibanMasked.includes('****'));

        // Public catalog must NOT leak IBAN or beneficiary name even after Owner Setup save
        const cat = await httpJson(port, '/api/commerce/catalog');
        assert.equal(cat.status, 200);
        assert.equal(cat.json.bankTransferReady, true);
        assert.equal(cat.json.pricingApprovalStatus, 'DRAFT');
        assert(!cat.text.includes('DE89370400440532013000'));
        assert(!cat.text.includes('Test Entity'));
        assert(!cat.text.includes('COBADEFFXXX'));

        // Save seller info & approve pricing in one click
        const sellerRes = await httpJson(port, '/api/commerce/admin/owner-setup/seller', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: {
            legalName: 'Test Seller',
            address: 'ul. Testowa 1, 00-001 Warszawa, PL',
            taxId: '',
            vatStatus: 'unregistered_business',
            supportEmail: 'support@example.com'
          }
        });
        assert.equal(sellerRes.status, 200);

        const approveRes = await httpJson(port, '/api/commerce/admin/owner-setup/approve-pricing', {
          method: 'POST',
          headers: { Authorization: `Bearer ${ownerToken}` },
          bodyObj: { approved: true }
        });
        assert.equal(approveRes.status, 200);
        assert.equal(approveRes.json.pricing.status, 'APPROVED');
        assert.equal(approveRes.json.readiness.missingCount, 0);

        // Order triggers honest local email outbox entry (smtpSent: false)
        const ordRes = await httpJson(port, '/api/commerce/orders', {
          method: 'POST',
          bodyObj: {
            tierId: 'PERSONAL',
            billingCycle: 'perpetual',
            customerEmail: 'buyer@example.com',
            customerName: 'Buyer One',
            acceptedTermsVersion: commerceConfig.TERMS_VERSION
          }
        });
        assert.equal(ordRes.status, 201);
        assert.equal(ordRes.json.order.paymentInstructions.configured, true);

        const outbox = await httpJson(port, '/api/commerce/admin/outbox', {
          headers: { Authorization: `Bearer ${ownerToken}` }
        });
        assert.equal(outbox.status, 200);
        assert.equal(outbox.json.deliveryMode, 'LOCAL_OUTBOX_NO_SMTP');
        assert(outbox.json.messages.length >= 1);
        assert.equal(outbox.json.messages[0].smtpSent, false);
        assert.equal(outbox.json.messages[0].template, 'ORDER_CREATED_PENDING_PAYMENT');
      }
    );
  });

  await test('LIC-01 & UI hygiene: package-lock root license synced; shop modals free of innerHTML/localStorage', async () => {
    const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
    assert.equal(lock.packages[''].license, 'SEE LICENSE IN LICENSE');

    for (const rel of ['src/shop/commercePortalModal.js', 'src/shop/ownerSetupPanel.js']) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      const codeOnly = src.split(/\r?\n/).filter((l) => !l.trim().startsWith('//')).join('\n');
      assert(!codeOnly.includes('innerHTML'), `${rel} must not use innerHTML`);
      assert(!codeOnly.includes('localStorage'), `${rel} must not store tokens in localStorage`);
    }
  });

  await test('COMMERCE-04: commercePortalModal wired in UI with password login & router mounted in Vite + Node', async () => {
    const mainSrc = fs.readFileSync(path.join(ROOT, 'src/main.js'), 'utf8');
    const rgSrc = fs.readFileSync(path.join(ROOT, 'src/ui/releaseGateModal.js'), 'utf8');
    const demoSrc = fs.readFileSync(path.join(ROOT, 'src/ui/demoShowcase.js'), 'utf8');
    const uiSrc = fs.readFileSync(path.join(ROOT, 'src/ui.js'), 'utf8');
    const modalSrc = fs.readFileSync(path.join(ROOT, 'src/shop/commercePortalModal.js'), 'utf8');
    const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
    const viteSrc = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');

    assert(mainSrc.includes('./shop/commercePortalModal.js'), 'src/main.js must wire commercePortalModal');
    assert(rgSrc.includes('commercePortalModal.js'), 'releaseGateModal must link to EKOTONE OWNER SETUP');
    assert(demoSrc.includes('demo-btn-owner-portal'), 'demoShowcase must provide owner portal trigger in More tray');
    assert(uiSrc.includes('btn-commerce-portal'), 'src/ui.js must expose commerce portal pill');
    assert(modalSrc.includes('unlockOwnerWithSecret') && modalSrc.includes('claimOwnerSecret'));
    assert(!modalSrc.includes('Wklej Bearer token właściciela'), 'Raw Bearer token prompt must be replaced with password login');
    assert(serverSrc.includes('commerceRouter.cjs'), 'server.js must mount commerceRouter.cjs');
    assert(viteSrc.includes('commerceRouter.cjs'), 'vite.config.ts must mount commerceRouter.cjs');
    const routerSrc = fs.readFileSync(path.join(ROOT, 'commerceRouter.cjs'), 'utf8');
    assert(routerSrc.includes("'/owner'") && routerSrc.includes("'/licencje'") && routerSrc.includes('/?setup=owner'));
  });

  console.log(`\nALL ${passed} COMMERCE & ENVIRONMENT TESTS PASSED`);
} finally {
  fs.rmSync(tempStoreDir, { recursive: true, force: true });
}
