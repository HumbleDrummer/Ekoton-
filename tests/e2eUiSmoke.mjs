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

  const serverProc = spawn('node', ['server.js'], {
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
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist'
      ]
    };
    const defaultExec = chromium.executablePath();
    const containerExec = '/ms-playwright/chrome-headless-shell-linux64/chrome-headless-shell';
    if ((!defaultExec || !fs.existsSync(defaultExec)) && fs.existsSync(containerExec)) {
      launchOptions.executablePath = containerExec;
    }

    browser = await chromium.launch(launchOptions);

    // 1. Desktop 1440x900 — Single-Feature Quantum Fur Demo auto-starts immediately
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1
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

    // Verify all other UI panels & navigation are hidden/locked
    for (const sel of ['#page-nav', '#scene-nav', '#btn-wider-menu', '#ui-root', '#mobile-floating-bar', '#demo-pose-dock', '#demo-welcome-card']) {
      const visible = await page.locator(sel).isVisible().catch(() => false);
      assert.equal(visible, false, `Non-demo element ${sel} must be hidden in single-feature demo mode`);
    }

    // Verify QPU Lab & Close buttons are omitted in strict single-feature demo
    assert.equal(await page.locator('#qfh-btn-open-lab').count(), 0, 'QPU Lab button must not appear in 1-feature demo');
    assert.equal(await page.locator('#qfh-btn-close').count(), 0, 'Close button must not appear in 1-feature demo');

    // Verify blocked shortcuts do not open other modals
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
    await page.click('.qfh-regime-btn[data-regime="rabi_superposition"]');
    await page.waitForSelector('.qfh-regime-btn[data-regime="rabi_superposition"].is-active', { timeout: 3000 });
    await page.click('.qfh-regime-btn[data-regime="bell_entanglement"]');
    await page.waitForSelector('.qfh-regime-btn[data-regime="bell_entanglement"].is-active', { timeout: 3000 });

    await page.click('#qfh-btn-collapse');
    await page.waitForTimeout(180);
    const statusText = await page.locator('#qfh-status-badge').textContent();
    assert(statusText && (statusText.includes('|00⟩') || statusText.includes('|11⟩')), `Expected correlated Bell collapse |00⟩ or |11⟩, got: ${statusText}`);

    // Minimize/expand HUD toggle
    await page.click('#qfh-btn-minimize');
    await page.waitForSelector('#ekotone-quantum-fur-hud.is-minimized', { timeout: 3000 });
    await page.click('#qfh-btn-minimize');
    await page.waitForSelector('#ekotone-quantum-fur-hud:not(.is-minimized)', { timeout: 3000 });

    await desktopCtx.close();

    // 2. Mobile 390x844 touch viewport check
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true
    });
    const mobilePage = await mobileCtx.newPage();
    mobilePage.on('pageerror', (err) => {
      pageErrors.push(`mobile pageerror: ${err.message}`);
    });

    await mobilePage.goto(BASE_URL, { waitUntil: 'load', timeout: 45000 });
    await mobilePage.waitForSelector('#ekotone-quantum-fur-hud', { state: 'visible', timeout: 30000 });

    const collapseBox = await mobilePage.locator('#qfh-btn-collapse').boundingBox();
    assert(collapseBox && collapseBox.height >= 44, 'Mobile quantum collapse button must be >= 44px');
    const hudBox = await mobilePage.locator('#ekotone-quantum-fur-hud').boundingBox();
    assert(hudBox && hudBox.x >= 0 && hudBox.x + hudBox.width <= 391, 'Mobile HUD must fit inside 390px viewport');

    await mobileCtx.close();

    assert.equal(pageErrors.length, 0, `Uncaught page errors detected:\n${pageErrors.join('\n')}`);
    assert.equal(fatalConsoleErrors.length, 0, `Console errors detected:\n${fatalConsoleErrors.join('\n')}`);

    console.log('--- E2E SINGLE-FEATURE QUANTUM FUR DEMO SMOKE TEST PASSED (DESKTOP + MOBILE) ---');
  } catch (err) {
    console.error('Captured pageErrors:', pageErrors);
    console.error('Captured consoleErrors:', fatalConsoleErrors);
    throw err;
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    serverProc.kill('SIGTERM');
  }
}

runE2E().catch((err) => {
  console.error('E2E UI Smoke Test Failed:', err);
  process.exit(1);
});
