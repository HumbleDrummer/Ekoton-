import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const shot = process.argv[2] || '3q';
const OUT_DIR = path.resolve('public/gallery');
fs.mkdirSync(OUT_DIR, { recursive: true });

const SHOTS = {
  '3q': {
    file: 'ekotone-angle-3q.jpg',
    badge: '◆ 3/4 ORBIT',
    title: 'Volumetric Fur & Puffik Duo / Ujęcie 3/4',
    meta: 'Bell |Φ+⟩ · 3D Entanglement',
    accent: '#06b6d4',
    glow1: 'rgba(6, 182, 212, 0.24)',
    glow2: 'rgba(245, 158, 11, 0.22)'
  },
  profile: {
    file: 'ekotone-side-profile.jpg',
    badge: '◈ PROFILE',
    title: 'Side Silhouette & Depth / Profil boczny 3D',
    meta: 'Real-Time Camera Orbit',
    accent: '#38bdf8',
    glow1: 'rgba(56, 189, 248, 0.24)',
    glow2: 'rgba(139, 92, 246, 0.18)'
  },
  sleep: {
    file: 'ekotone-pose-sleep.jpg',
    badge: '◐ SLEEP MODE',
    title: 'Cozy Rest Pose / Tryb drzemki',
    meta: 'Dimmed Ambient Lighting',
    accent: '#f59e0b',
    glow1: 'rgba(245, 158, 11, 0.24)',
    glow2: 'rgba(124, 58, 237, 0.18)'
  },
  wave: {
    file: 'ekotone-pose-wave.jpg',
    badge: '≈ WIND WAVE',
    title: 'Dynamic Fur Impulse / Fala wiatru',
    meta: 'GPU Wind Field Simulation',
    accent: '#22d3ee',
    glow1: 'rgba(34, 211, 238, 0.28)',
    glow2: 'rgba(56, 189, 248, 0.16)'
  },
  rabi: {
    file: 'ekotone-regime-rabi.jpg',
    badge: '● RABI |+⟩',
    title: 'Harmonic Superposition / Oscylacje Rabiego',
    meta: 'Interference Fringes · GLSL',
    accent: '#06b6d4',
    glow1: 'rgba(6, 182, 212, 0.28)',
    glow2: 'rgba(245, 158, 11, 0.14)'
  },
  ghz: {
    file: 'ekotone-regime-ghz.jpg',
    badge: '✦ GHZ 4Q',
    title: '4-Qubit Entangled State / Splątanie GHZ 4Q',
    meta: 'Multi-Qubit Phase Coupling',
    accent: '#818cf8',
    glow1: 'rgba(99, 102, 241, 0.30)',
    glow2: 'rgba(6, 182, 212, 0.20)'
  },
  collapse: {
    file: 'ekotone-regime-collapse.jpg',
    badge: '◆ COLLAPSE |ψ⟩',
    title: 'Measurement Flash / Kolaps funkcji falowej',
    meta: 'Correlated Bell Outcome',
    accent: '#f59e0b',
    glow1: 'rgba(245, 158, 11, 0.34)',
    glow2: 'rgba(245, 158, 11, 0.22)'
  },
  decoherence: {
    file: 'ekotone-regime-decoherence.jpg',
    badge: '▲ DECOHERENCE',
    title: 'Thermal Drift Noise / Dekoherecja termiczna',
    meta: 'T₂ Decay & Fidelity Loss',
    accent: '#ef4444',
    glow1: 'rgba(239, 68, 68, 0.26)',
    glow2: 'rgba(245, 158, 11, 0.16)'
  }
};

const cfg = SHOTS[shot];
if (!cfg) {
  console.error('Unknown shot:', shot);
  process.exit(1);
}

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(`${url}/healthz`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Server did not start in time');
}

async function run() {
  const { chromium } = await import('playwright');
  const port = 4200 + Math.floor(Math.random() * 400);
  const baseUrl = `http://127.0.0.1:${port}`;

  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, PORT: String(port), PUBLIC_RELEASE_MODE: 'true' },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let browser;
  try {
    await waitForHealth(baseUrl);
    const opts = {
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
      opts.executablePath = containerExec;
    }

    browser = await chromium.launch(opts);
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();

    await page.addInitScript(() => {
      window.__origRAF = window.requestAnimationFrame.bind(window);
      window.__captureReq = null;
      window.__capturedUrl = null;
      window.__frameCount = 0;
      window.requestAnimationFrame = (cb) => window.__origRAF((t) => {
        cb(t);
        window.__frameCount++;
        if (window.__captureReq && window.__frameCount >= window.__captureReq.targetFrame) {
          window.__captureReq = null;
          const c = document.querySelector('#canvas-container canvas');
          window.__capturedUrl = c ? c.toDataURL('image/png') : '';
        }
      });
      window.__grabNext = (delta = 1) => new Promise((resolve, reject) => {
        window.__capturedUrl = null;
        window.__captureReq = { targetFrame: window.__frameCount + delta };
        const t0 = Date.now();
        const poll = () => {
          if (window.__capturedUrl) return resolve(window.__capturedUrl);
          if (Date.now() - t0 > 90000) return reject(new Error('grab timeout'));
          setTimeout(poll, 120);
        };
        poll();
      });
    });

    await page.goto(baseUrl, { waitUntil: 'load', timeout: 60000 });
    await page.waitForSelector('body.single-feature-quantum-demo', { timeout: 30000 });
    await page.waitForSelector('#ekotone-quantum-fur-hud', { state: 'visible', timeout: 30000 });
    await page.waitForSelector('#demo-pose-dock', { state: 'visible', timeout: 20000 });

    async function dragOrbit(dx, dy) {
      await page.mouse.move(140, 180);
      await page.mouse.down();
      await page.mouse.move(140 + dx * 0.5, 180 + dy * 0.5);
      await page.mouse.move(140 + dx, 180 + dy);
      await page.mouse.up();
    }

    if (shot === '3q') {
      await dragOrbit(185, -45);
    } else if (shot === 'profile') {
      await dragOrbit(330, 10);
    } else if (shot === 'sleep') {
      await page.evaluate(() => document.querySelectorAll('#demo-pose-dock button')[2]?.click());
    } else if (shot === 'wave') {
      await page.evaluate(() => document.querySelectorAll('#demo-pose-dock button')[3]?.click());
    } else if (shot === 'rabi') {
      await page.evaluate(() => document.querySelector('.qfh-regime-btn[data-regime="rabi_superposition"]')?.click());
    } else if (shot === 'ghz') {
      await page.evaluate(() => document.querySelector('.qfh-regime-btn[data-regime="ghz_4q"]')?.click());
    } else if (shot === 'collapse') {
      await page.evaluate(() => document.querySelector('#qfh-btn-collapse')?.click());
    } else if (shot === 'decoherence') {
      await page.evaluate(() => document.querySelector('.qfh-regime-btn[data-regime="decoherence"]')?.click());
    }

    const waitFrames = shot === 'sleep' ? 2 : 1;
    const rawDataUrl = await page.evaluate((n) => window.__grabNext(n), waitFrames);

    const out = await page.evaluate(async ({ dataUrl, cfg }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const W = 1280, H = 720;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');

      const base = ctx.createLinearGradient(0, 0, W, H);
      base.addColorStop(0, '#07090e');
      base.addColorStop(0.5, '#0b1020');
      base.addColorStop(1, '#07090e');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);

      const g1 = ctx.createRadialGradient(600, 340, 30, 600, 340, 520);
      g1.addColorStop(0, cfg.glow1);
      g1.addColorStop(0.55, 'rgba(56, 189, 248, 0.05)');
      g1.addColorStop(1, 'rgba(7, 9, 14, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, W, H);

      const g2 = ctx.createRadialGradient(980, 400, 20, 980, 400, 320);
      g2.addColorStop(0, cfg.glow2);
      g2.addColorStop(1, 'rgba(7, 9, 14, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, W, H);

      ctx.drawImage(img, 0, 0, W, H);

      ctx.fillStyle = 'rgba(7, 9, 14, 0.80)';
      ctx.fillRect(0, 658, W, 62);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
      ctx.fillRect(0, 658, W, 1);

      ctx.fillStyle = cfg.accent;
      ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(cfg.badge, 28, 694);
      const bw = ctx.measureText(cfg.badge).width;

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 17px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(cfg.title, 44 + bw, 695);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '500 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(cfg.meta, 1252, 694);

      return c.toDataURL('image/jpeg', 0.90);
    }, { dataUrl: rawDataUrl, cfg });

    const buf = Buffer.from(out.replace(/^data:image\/jpeg;base64,/, ''), 'base64');
    fs.writeFileSync(path.join(OUT_DIR, cfg.file), buf);
    console.log('SAVED', cfg.file, buf.length, 'bytes');
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill('SIGTERM');
    process.exit(0);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
