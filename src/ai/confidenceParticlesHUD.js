// Wizualizator Świecących Cząsteczek HUD zsynchronizowany z Poziomem Pewności Neuro-Głosu
// Renderuje lekkie cząsteczki na <canvas> w rytmie częstotliwości interakcji użytkownika (Hz & confidenceLevel).

import { voiceEngine } from './voiceEngine.js';

/**
 * @param {HTMLCanvasElement | null} canvas
 * @param {{ mode?: 'strip' | 'field' }} [options]
 */
export function createHUDConfidenceParticles(canvas, options = {}) {
  if (!canvas || typeof window === 'undefined') {
    return { destroy: () => {} };
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { destroy: () => {} };
  }

  const mode = options.mode || 'field'; // 'strip' | 'field'
  const particleCount = mode === 'strip' ? 22 : 42;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isReducedMotion = reducedMotionQuery.matches;

  /** @type {Array<{ nx: number; ny: number; phase: number; speed: number; baseRadius: number; hueMix: number }>} */
  const particles = [];
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      nx: Math.random(),
      ny: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.45 + Math.random() * 0.85,
      baseRadius: mode === 'strip' ? (1.1 + Math.random() * 1.4) : (1.5 + Math.random() * 2.1),
      hueMix: Math.random()
    });
  }

  let width = 300;
  let height = mode === 'strip' ? 28 : 82;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let rafId = 0;
  let destroyed = false;
  let lastTime = performance.now();
  let pulsePhase = 0;
  let smoothedConfidence = voiceEngine.getConfidenceMetrics().confidenceLevel || 0.2;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(120, Math.round(rect.width || canvas.parentElement?.clientWidth || 300));
    height = Math.max(mode === 'strip' ? 24 : 74, Math.round(rect.height || (mode === 'strip' ? 28 : 82)));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();

  /** @type {ResizeObserver | null} */
  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(canvas);
  }

  /** @param {MediaQueryListEvent} e */
  const onMotionChange = (e) => {
    isReducedMotion = e.matches;
  };
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', onMotionChange);
  }

  /** @param {number} now */
  const drawFrame = (now) => {
    if (destroyed) return;
    rafId = requestAnimationFrame(drawFrame);

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    // Pobierz bieżącą metrykę pewności obliczoną na podstawie częstotliwości interakcji
    const conf = voiceEngine.getConfidenceMetrics();
    const targetConf = conf.confidenceLevel;
    smoothedConfidence += (targetConf - smoothedConfidence) * Math.min(1, dt * 4.5);

    const pulseHz = isReducedMotion ? 0.25 : conf.pulseHz;
    pulsePhase += dt * pulseHz * Math.PI * 2;
    const globalBeat = isReducedMotion ? 0.55 : (0.5 + 0.5 * Math.sin(pulsePhase));

    const speakBoost = voiceEngine.isSpeaking ? 0.32 : 0.0;
    const activeIntensity = Math.min(1.0, smoothedConfidence * 0.85 + speakBoost + 0.15);

    ctx.clearRect(0, 0, width, height);

    // Subtelne tło pasma energetycznego w trybie pełnego pola
    if (mode === 'field') {
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, `rgba(6, 182, 212, ${0.03 + activeIntensity * 0.06})`);
      grad.addColorStop(0.5, `rgba(56, 189, 248, ${0.06 + globalBeat * activeIntensity * 0.11})`);
      grad.addColorStop(1, `rgba(251, 191, 36, ${0.02 + smoothedConfidence * 0.08})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    const driftScale = isReducedMotion ? 0.04 : (0.08 + smoothedConfidence * 0.28 + speakBoost * 0.2);

    // Połączenia neuronowe w polu Voice przy wyższej pewności
    if (mode === 'field' && smoothedConfidence > 0.28) {
      ctx.lineWidth = 0.75;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        const ax = a.nx * width;
        const ay = a.ny * height;
        for (let j = i + 1; j < Math.min(i + 5, particles.length); j++) {
          const b = particles[j];
          const bx = b.nx * width;
          const by = b.ny * height;
          const dist = Math.hypot(ax - bx, ay - by);
          if (dist < 62) {
            const alpha = (1 - dist / 62) * (0.09 + smoothedConfidence * 0.20) * (0.65 + globalBeat * 0.35);
            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.stroke();
          }
        }
      }
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!isReducedMotion) {
        p.nx += dt * p.speed * driftScale * (mode === 'strip' ? 0.45 : 0.22);
        if (p.nx > 1.04) p.nx = -0.04;
        p.ny += Math.sin(pulsePhase * 0.45 + p.phase) * dt * (mode === 'strip' ? 0.06 : 0.09);
        if (p.ny < 0.1) p.ny = 0.9;
        if (p.ny > 0.9) p.ny = 0.1;
      }

      const x = p.nx * width;
      const y = p.ny * height;
      const localBeat = isReducedMotion ? 0.6 : (0.5 + 0.5 * Math.sin(pulsePhase + p.phase * 0.35));
      const beatMix = globalBeat * 0.65 + localBeat * 0.35;

      const radius = p.baseRadius * (0.75 + beatMix * (0.45 + smoothedConfidence * 0.65));
      const glowRadius = radius * (2.2 + smoothedConfidence * 1.8);

      // Kolor przechodzi od chłodnego błękitu (niska pewność) do cyjanowo-złotego rezonansu (wysoka pewność)
      const warmMix = Math.max(0, (smoothedConfidence - 0.52) * 2.0) * p.hueMix;
      const r = Math.round(56 + warmMix * 195);
      const g = Math.round(189 + warmMix * 26);
      const b = Math.round(248 - warmMix * 175);
      const alpha = 0.32 + beatMix * (0.35 + activeIntensity * 0.33);

      const radial = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
      radial.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, alpha + 0.18).toFixed(3)})`);
      radial.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`);
      radial.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = radial;
      ctx.beginPath();
      ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  rafId = requestAnimationFrame(drawFrame);

  return {
    resize,
    destroy: () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (reducedMotionQuery.removeEventListener) {
        reducedMotionQuery.removeEventListener('change', onMotionChange);
      }
    }
  };
}
