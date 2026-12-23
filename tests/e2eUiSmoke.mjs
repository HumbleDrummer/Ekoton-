import { spawn } from 'child_process';
import assert from 'node:assert/strict';

const TEST_PORT = Number(process.env.E2E_PORT) || 4173;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/healthz`);
      if (res.ok) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not respond on ${url}/healthz within ${timeoutMs}ms`);
}

async function runE2E() {
  let chromium;
  try {
    ({ chromium } = await import('playwright'));
  } catch (err) {
    throw new Error(`Playwright package not installed: ${err.message}`);
  }

  const serverProc = spawn(process.execPath, ['server.js'], {
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      PUBLIC_RELEASE_MODE: 'true'
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let browser = null;
  const pageErrors = [];
  const fatalConsoleErrors = [];

  try {
    await waitForHealth(BASE_URL, 15000);

    const fs = await import('fs');
    const launchOptions = {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--disable-gpu-vsync'
      ]
    };
    const defaultExec = chromium.executablePath();
    const containerExec = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
    if ((!defaultExec || !fs.existsSync(defaultExec)) && fs.existsSync(containerExec)) {
      launchOptions.executablePath = containerExec;
    }

    browser = await chromium.launch(launchOptions);

    // 1. Desktop 1440x900 — Single-Feature Quantum Fur Demo auto-starts immediately
    const t0 = Date.now();
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
      serviceWorkers: 'block',
      reducedMotion: 'reduce'
    });
    const page = await desktopCtx.newPage();

    page.on('pageerror', (err) => {
      pageErrors.push(`desktop pageerror: ${err.message}`);
    });
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!text.includes('WebSocket') && !text.includes('manifest')) {
          fatalConsoleErrors.push(`desktop console.error: ${text}`);
        }
      }
    });

    await page.goto(BASE_URL, { waitUntil: 'load', timeout: 45000 });
    await page.waitForSelector('body.single-feature-quantum-demo', { timeout: 30000 });
    await page.waitForSelector('#ekotone-quantum-fur-hud', { state: 'visible', timeout: 20000 });

    // Verify private/admin UI panels & welcome card are hidden/locked
    for (const sel of ['#page-nav', '#scene-nav', '#btn-wider-menu', '#ui-root', '#mobile-floating-bar', '#demo-welcome-card']) {
      const visible = await page.locator(sel).isVisible().catch(() => false);
      assert.equal(visible, false, `Non-demo element ${sel} must be hidden in demo mode`);
    }

    // Verify Ekotone interactive play dock is visible at top and does not overlap bottom quantum HUD
    await page.waitForSelector('#demo-pose-dock', { state: 'visible', timeout: 10000 });
    const deskDockBox = await page.locator('#demo-pose-dock').boundingBox();
    const deskQfhBox = await page.locator('#ekotone-quantum-fur-hud').boundingBox();
    assert(deskDockBox && deskQfhBox && deskDockBox.y + deskDockBox.height < deskQfhBox.y, 'Top Ekotone dock must not overlap bottom quantum HUD on desktop');

    // Verify QPU Lab & Close buttons are omitted in public demo
    assert.equal(await page.locator('#qfh-btn-open-lab').count(), 0, 'QPU Lab button must not appear in public demo');
    assert.equal(await page.locator('#qfh-btn-close').count(), 0, 'Close button must not appear in public demo');

    // Verify Ekotone pose button interaction works (toggle sleep on/off)
    const sleepBtn = page.locator('#demo-pose-dock button').nth(2);
    await sleepBtn.click();
    await page.waitForTimeout(120);
    assert.equal(await sleepBtn.getAttribute('aria-pressed'), 'true', 'Sleep toggle must activate');
    await sleepBtn.click();
    await page.waitForTimeout(120);
    assert.equal(await sleepBtn.getAttribute('aria-pressed'), 'false', 'Sleep toggle must deactivate');

    // Verify expanded Ekotone play tray opens cleanly without overlapping quantum HUD
    await page.click('#demo-btn-more');
    await page.waitForSelector('#demo-play-tray', { state: 'visible', timeout: 10000 });
    const trayBox = await page.locator('#demo-play-tray').boundingBox();
    assert(trayBox && trayBox.y + trayBox.height < deskQfhBox.y, 'Expanded play tray must not overlap bottom quantum HUD on desktop');

    // Switch scene, hairstyle, plasma glow & reset camera
    await page.click('#demo-play-tray [data-scene="multiverse"]', { timeout: 25000 });
    await page.waitForSelector('#demo-play-tray [data-scene="multiverse"].is-active', { timeout: 20000 });
    await page.keyboard.press('Digit1');
    await page.waitForSelector('#demo-play-tray [data-scene="studio"].is-active', { timeout: 20000 });
    await page.click('#demo-play-tray [data-hairstyle="2"]', { timeout: 20000 });
    await page.waitForSelector('#demo-play-tray [data-hairstyle="2"].is-active', { timeout: 20000 });
    await page.waitForSelector('#demo-btn-plasma.is-active', { timeout: 20000 });
    const plasmaCheck = await page.evaluate(() => {
      const btn = document.querySelector('#demo-btn-plasma');
      if (!btn) return { ok: false, reason: 'missing' };
      const r = btn.getBoundingClientRect();
      const topEl = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const hitSelf = Boolean(topEl && (topEl === btn || btn.contains(topEl)));
      return {
        ok: r.width > 0 && r.height > 0 && !btn.disabled && hitSelf,
        rect: { x: r.x, y: r.y, w: r.width, h: r.height },
        topTag: topEl ? `${topEl.tagName}#${topEl.id}` : 'null',
        disabled: Boolean(btn.disabled)
      };
    });
    assert(plasmaCheck.ok, `#demo-btn-plasma must be visible, enabled, and unobstructed, got: ${JSON.stringify(plasmaCheck)}`);
    // SwiftShader software WebGL2 saturates rAF stability checks; hit-test verified above (matching lines 168-181).
    await page.click('#demo-btn-plasma', { force: true, timeout: 20000 });
    await page.waitForSelector('#demo-btn-plasma:not(.is-active)', { timeout: 20000 });
    assert.equal(await page.locator('#demo-btn-plasma').getAttribute('aria-pressed'), 'false', 'Plasma toggle must deactivate');
    await page.click('#demo-btn-plasma', { force: true, timeout: 20000 });
    await page.waitForSelector('#demo-btn-plasma.is-active', { timeout: 20000 });
    assert.equal(await page.locator('#demo-btn-plasma').getAttribute('aria-pressed'), 'true', 'Plasma toggle must reactivate');
    await page.keyboard.press('KeyR');

    // Verify Neuro-Voice Foundation button in play tray opens laboratory modal
    await page.click('#demo-btn-neuro-voice', { timeout: 15000 });
    await page.waitForSelector('#ekotone-neuro-voice-modal', { state: 'visible', timeout: 10000 });
    const hasPhonemeSelect = await page.locator('#neuro-voice-select-phoneme').isVisible();
    assert.equal(hasPhonemeSelect, true, 'Neuro-voice modal must display phoneme selector');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#ekotone-neuro-voice-modal', { state: 'detached', timeout: 10000 });

    // Verify compact tray synapse slider updates % and syncs with floating Synapsy Fizyki 3D window
    await page.locator('#demo-tray-synapse-wind').evaluate((el) => {
      const inp = /** @type {HTMLInputElement} */ (el);
      inp.value = '1.75';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.waitForTimeout(80);
    const trayWindPct = await page.locator('#demo-tray-synapse-pct-wind').textContent();
    assert.equal(trayWindPct, '175%', `Tray wind synapse pct must update to 175%, got: ${trayWindPct}`);

    await page.click('#demo-btn-synapses-float', { force: true, timeout: 15000 });
    await page.waitForSelector('#ekotone-synaptic-floating-window', { state: 'visible', timeout: 10000 });
    const floatWindPct = await page.locator('#synaptic-float-pct-wind').textContent();
    assert.equal(floatWindPct, '175%', `Floating window wind pct must stay synced at 175%, got: ${floatWindPct}`);
    await page.click('#synaptic-float-close', { force: true, timeout: 10000 });
    await page.waitForSelector('#ekotone-synaptic-floating-window', { state: 'detached', timeout: 10000 });

    // Verify Synapsy Lab button opens Neuro-Voice modal on Synapsy Fizyki tab
    await page.click('#demo-btn-synapses-lab', { force: true, timeout: 15000 });
    await page.waitForSelector('#ekotone-neuro-voice-modal', { state: 'visible', timeout: 10000 });
    assert.equal(await page.locator('#synapse-weight-wind').isVisible(), true, 'Synapsy Fizyki tab must show wind weight slider');
    assert.equal(await page.locator('#synapse-hebbian-toggle').isVisible(), true, 'Synapsy Fizyki tab must show Hebbian toggle');
    assert.equal(await page.locator('#synapse-gravity-force').isVisible(), true, 'Synapsy Fizyki tab must show Fur Gravity slider');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#ekotone-neuro-voice-modal', { state: 'detached', timeout: 10000 });

    await page.click('#demo-btn-more', { timeout: 20000 });
    await page.waitForSelector('#demo-play-tray', { state: 'hidden', timeout: 20000 });

    // Verify live PL/EN toggle updates both top Ekotone dock and bottom quantum HUD
    const beforeTitle = await page.locator('#qfh-title-label').textContent();
    await page.click('#demo-btn-lang');
    await page.waitForTimeout(150);
    const afterTitle = await page.locator('#qfh-title-label').textContent();
    assert.notEqual(beforeTitle, afterTitle, 'Live PL/EN toggle must update bottom quantum HUD title');
    await page.click('#demo-btn-lang');
    await page.waitForTimeout(150);

    // Verify Owner / Licenses button is directly visible in #demo-pose-dock and opens EKOTONE OWNER SETUP
    await page.waitForSelector('#demo-btn-owner-portal', { state: 'visible', timeout: 10000 });
    await page.click('#demo-btn-owner-portal', { force: true, timeout: 20000 });
    await page.waitForSelector('#ekotone-commerce-portal-modal', { state: 'visible', timeout: 15000 });
    await page.waitForSelector('#commerce-tab-owner_setup', { state: 'visible', timeout: 10000 });
    await page.waitForSelector('#commerce-owner-login-form', { state: 'visible', timeout: 10000 });
    await page.click('#commerce-portal-close-btn', { force: true, timeout: 10000 });
    await page.waitForSelector('#ekotone-commerce-portal-modal', { state: 'hidden', timeout: 10000 });

    // Verify Cinema Mode (H) hides both docks and ESC restores them
    await page.keyboard.press('KeyH');
    await page.waitForSelector('body.cinema-mode-active', { timeout: 20000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('body:not(.cinema-mode-active)', { timeout: 20000 });

    // Verify blocked shortcuts do not open private modals
    await page.keyboard.press('Shift+KeyV');
    await page.keyboard.press('Shift+KeyQ');
    await page.keyboard.press('Shift+Slash');
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#ekotone-voice-studio-modal').isVisible().catch(() => false), false, 'Voice Studio shortcut must be locked');
    assert.equal(await page.locator('#ekotone-quantum-lab-modal').isVisible().catch(() => false), false, 'QPU Lab shortcut must be locked');
    assert.equal(await page.locator('#ekotone-shortcuts-modal').isVisible().catch(() => false), false, 'Shortcuts modal must be locked');

    // Verify live CHSH telemetry
    const chshText = await page.locator('#qfh-val-chsh').textContent();
    const chshVal = Number(chshText);
    assert(Number.isFinite(chshVal) && chshVal > 1.5, `Expected live S_CHSH readout > 1.5, got: ${chshText}`);

    // Switch regimes & trigger Bell wavefunction collapse
    await page.click('.qfh-regime-btn[data-regime="rabi_superposition"]', { force: true, timeout: 20000 });
    await page.waitForSelector('.qfh-regime-btn[data-regime="rabi_superposition"].is-active', { timeout: 20000 });
    await page.click('.qfh-regime-btn[data-regime="bell_entanglement"]', { force: true, timeout: 20000 });
    await page.waitForSelector('.qfh-regime-btn[data-regime="bell_entanglement"].is-active', { timeout: 20000 });

    await page.click('#qfh-btn-collapse', { force: true, timeout: 20000 });
    await page.waitForTimeout(250);
    const statusText = await page.locator('#qfh-status-badge').textContent();
    assert(statusText && (statusText.includes('|00⟩') || statusText.includes('|11⟩')), `Expected correlated Bell collapse |00⟩ or |11⟩, got: ${statusText}`);

    // Minimize/expand HUD toggle
    await page.click('#qfh-btn-minimize', { force: true, timeout: 20000 });
    await page.waitForSelector('#ekotone-quantum-fur-hud.is-minimized', { timeout: 20000 });
    await page.click('#qfh-btn-minimize', { force: true, timeout: 20000 });
    await page.waitForSelector('#ekotone-quantum-fur-hud:not(.is-minimized)', { timeout: 20000 });

    await Promise.race([desktopCtx.close(), new Promise((r) => setTimeout(r, 3000))]);
    console.log(`Desktop E2E verified in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

    // 2. Mobile 390x844 touch viewport check
    const tMob = Date.now();
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      serviceWorkers: 'block',
      reducedMotion: 'reduce'
    });
    const mobilePage = await mobileCtx.newPage();
    mobilePage.on('pageerror', (err) => {
      pageErrors.push(`mobile pageerror: ${err.message}`);
    });

    await mobilePage.goto(BASE_URL, { waitUntil: 'load', timeout: 45000 });
    await mobilePage.waitForSelector('#ekotone-quantum-fur-hud', { state: 'visible', timeout: 30000 });
    await mobilePage.waitForSelector('#demo-pose-dock', { state: 'visible', timeout: 10000 });

    const collapseBox = await mobilePage.locator('#qfh-btn-collapse').boundingBox();
    assert(collapseBox && collapseBox.height >= 44, 'Mobile quantum collapse button must be >= 44px');
    const hudBox = await mobilePage.locator('#ekotone-quantum-fur-hud').boundingBox();
    assert(hudBox && hudBox.x >= 0 && hudBox.x + hudBox.width <= 391, 'Mobile HUD must fit inside 390px viewport');
    const mobDockBox = await mobilePage.locator('#demo-pose-dock').boundingBox();
    assert(mobDockBox && mobDockBox.y + mobDockBox.height < hudBox.y, 'Mobile top Ekotone dock must not overlap bottom quantum HUD');

    const mobOwnerBox = await mobilePage.locator('#demo-btn-owner-portal').boundingBox();
    assert(
      mobOwnerBox && mobOwnerBox.x >= 0 && mobOwnerBox.x + mobOwnerBox.width <= 391 && mobOwnerBox.y + mobOwnerBox.height < hudBox.y,
      'Mobile Owner / Licenses floating button must fit inside viewport above bottom HUD'
    );

    await mobilePage.click('#demo-btn-more');
    await mobilePage.waitForSelector('#demo-play-tray', { state: 'visible', timeout: 10000 });
    const mobTrayBox = await mobilePage.locator('#demo-play-tray').boundingBox();
    assert(mobTrayBox && mobTrayBox.y + mobTrayBox.height < hudBox.y, 'Mobile expanded play tray must not overlap bottom quantum HUD');
    const mobPlasmaBox = await mobilePage.locator('#demo-btn-plasma').boundingBox();
    assert(mobPlasmaBox && mobPlasmaBox.height >= 44, 'Mobile expanded play tray buttons must have >= 44px touch target');

    await Promise.race([mobileCtx.close(), new Promise((r) => setTimeout(r, 3000))]);
    console.log(`Mobile E2E verified in ${((Date.now() - tMob) / 1000).toFixed(1)}s`);

    assert.equal(pageErrors.length, 0, `Uncaught page errors detected:\n${pageErrors.join('\n')}`);
    assert.equal(fatalConsoleErrors.length, 0, `Console errors detected:\n${fatalConsoleErrors.join('\n')}`);

    console.log('--- E2E EKOTONE + QUANTUM FUR DEMO SMOKE TEST PASSED (DESKTOP + MOBILE) ---');
  } catch (err) {
    console.error('Captured pageErrors:', pageErrors);
    console.error('Captured consoleErrors:', fatalConsoleErrors);
    throw err;
  } finally {
    if (browser) {
      await Promise.race([browser.close().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
    }
    try {
      serverProc.stdout?.destroy();
      serverProc.stderr?.destroy();
      serverProc.kill('SIGTERM');
      setTimeout(() => {
        try { serverProc.kill('SIGKILL'); } catch {}
      }, 800).unref();
    } catch {}
  }
}

runE2E()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('E2E UI Smoke Test Failed:', err);
    process.exit(1);
  });
