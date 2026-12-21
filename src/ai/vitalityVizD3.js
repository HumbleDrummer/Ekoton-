// @ts-nocheck -- TODO: migrate to strict checkJs
// Ekotone Vitality D3.js Data-Viz Component
// Visualizes real-time creature 'vitality' metrics:
// 1. Physics stress (Verlet strain, inertia force, shockwave)
// 2. Emotion state (Joy, liveliness, calm/sleep, empathy index)
// 3. Hair shading performance (GPU frame time, active strands, shells, stability)
import * as d3 from 'd3';
import { vitalityEngine } from './vitalityEngine.js';

export class VitalityVizD3 {
  constructor(containerElement, onNotification = null) {
    this.container = containerElement;
    this.onNotification = onNotification;
    this.isMounted = false;
    this.rafId = null;
    this.lastRenderTime = 0;
    this.renderInterval = 1000 / 25; // 25 Hz update rate for high efficiency

    // Radar axes definition
    this.radarAxes = [
      { key: 'verletStrain', label: 'STRAIN', category: 'physics' },
      { key: 'inertiaForce', label: 'INERTIA', category: 'physics' },
      { key: 'joy', label: 'JOY', category: 'emotion' },
      { key: 'liveliness', label: 'ENERGY', category: 'emotion' },
      { key: 'calm', label: 'CALM', category: 'emotion' },
      { key: 'frameStability', label: 'GPU-STAB', category: 'performance' }
    ];

    this.initDOM();
    this.initD3Charts();
    this.startLoop();
  }

  initDOM() {
    this.container.innerHTML = `
      <div class="vitality-viz-root">
        <!-- 1. Header Toolbar z precyzyjnymi kontrolkami -->
        <div class="vitality-toolbar">
          <div class="vitality-status-tag">
            <span class="vitality-stream-dot" id="viz-stream-dot"></span>
            <span class="vitality-stream-label" id="viz-stream-label">STREAM: NOMINAL (25 Hz)</span>
          </div>

          <div class="vitality-actions">
            <button class="vitality-tool-btn" id="btn-viz-pause" title="Zatrzymaj lub wznów rejestrację">
              <span id="btn-viz-pause-icon">⏸</span>
              <span id="btn-viz-pause-text">Zatrzymaj</span>
            </button>
            <button class="vitality-tool-btn highlight" id="btn-viz-stress" title="Wstrzyknij impuls naprężenia fizyki">
              ⚡ +Impuls
            </button>
            <button class="vitality-tool-btn" id="btn-viz-export" title="Eksportuj telemetrię do pliku JSON">
              💾 JSON
            </button>
          </div>
        </div>

        <!-- 2. Wstęga wskaźników telemetrycznych (Science/Biotech Format) -->
        <div class="vitality-metric-ribbon">
          <div class="vitality-metric-card">
            <span class="v-card-label">NAPRĘŻENIE FIZYKI</span>
            <div class="v-card-val-row">
              <span class="v-card-val text-amber" id="v-val-stress">0.12</span>
              <span class="v-card-unit">STRAIN / G</span>
            </div>
          </div>
          <div class="vitality-metric-card">
            <span class="v-card-label">WEKTOR RADOŚCI</span>
            <div class="v-card-val-row">
              <span class="v-card-val text-pink" id="v-val-joy">85%</span>
              <span class="v-card-unit">EMPATHY</span>
            </div>
          </div>
          <div class="vitality-metric-card">
            <span class="v-card-label">CIENIOWANIE MARSCHNERA</span>
            <div class="v-card-val-row">
              <span class="v-card-val text-cyan" id="v-val-fps">60 FPS</span>
              <span class="v-card-unit" id="v-val-strands">60k STRANDS</span>
            </div>
          </div>
        </div>

        <!-- 3. Główny obszar wykresów D3 (Radar 6-osiowy + Oscyloskop czasowy) -->
        <div class="vitality-charts-split">
          <!-- Lewy panel: Radar Witalności D3 -->
          <div class="vitality-chart-box radar-box">
            <div class="v-chart-title-bar">
              <span class="v-chart-title">PROFIL WITALNOŚCI (RADAR D3)</span>
              <span class="v-chart-sub">POLAR 6-AXIS</span>
            </div>
            <div class="v-chart-canvas-wrap" id="vitality-radar-d3-container"></div>
          </div>

          <!-- Prawy panel: Podwójny Oscyloskop Czasowy D3 -->
          <div class="vitality-chart-box osc-box">
            <div class="v-chart-title-bar">
              <span class="v-chart-title">OSCYLOSKOP NAPRĘŻEŃ & EMOCJI (D3)</span>
              <div class="osc-legend">
                <span class="osc-leg-item leg-amber">● Stres</span>
                <span class="osc-leg-item leg-fuchsia">● Witalność</span>
              </div>
            </div>
            <div class="v-chart-canvas-wrap" id="vitality-osc-d3-container"></div>
          </div>
        </div>

        <!-- 4. Pasek wydajności cieniowania futra -->
        <div class="vitality-footer-bar">
          <span class="v-foot-item">Silnik: <strong id="v-foot-gpu">WebGPU 64-Shells</strong></span>
          <span class="v-foot-item">Opóźnienie ramki: <strong id="v-foot-ms">16.6 ms</strong></span>
          <span class="v-foot-item">Empatia stworka: <strong id="v-foot-empathy">88 / 100</strong></span>
        </div>
      </div>
    `;

    this.bindEvents();
    this.isMounted = true;
  }

  bindEvents() {
    const pauseBtn = this.container.querySelector('#btn-viz-pause');
    const pauseIcon = this.container.querySelector('#btn-viz-pause-icon');
    const pauseText = this.container.querySelector('#btn-viz-pause-text');
    const streamDot = this.container.querySelector('#viz-stream-dot');
    const streamLabel = this.container.querySelector('#viz-stream-label');

    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        const isPaused = vitalityEngine.togglePause();
        if (pauseIcon) pauseIcon.textContent = isPaused ? '▶' : '⏸';
        if (pauseText) pauseText.textContent = isPaused ? 'Wznów' : 'Zatrzymaj';
        if (streamDot) streamDot.classList.toggle('paused', isPaused);
        if (streamLabel) streamLabel.textContent = isPaused ? 'STREAM: ZATRZYMANY' : 'STREAM: NOMINAL (25 Hz)';
        if (this.onNotification) {
          this.onNotification(isPaused ? 'Telemetria D3: Próbkowanie zatrzymane' : 'Telemetria D3: Próbkowanie wznowione');
        }
      });
    }

    const stressBtn = this.container.querySelector('#btn-viz-stress');
    if (stressBtn) {
      stressBtn.addEventListener('click', () => {
        vitalityEngine.injectStress(0.65);
        if (this.onNotification) {
          this.onNotification('⚡ Wstrzyknięto impuls naprężenia fizyki (+0.65 G)! Obserwuj oscyloskop D3');
        }
      });
    }

    const exportBtn = this.container.querySelector('#btn-viz-export');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        vitalityEngine.exportJson();
        if (this.onNotification) {
          this.onNotification('💾 Wyeksportowano raport witalności Ekotone (.json)');
        }
      });
    }
  }

  initD3Charts() {
    this.initRadarChart();
    this.initOscilloscopeChart();
  }

  // ==========================================
  // 1. Radar / Spider Chart 6-Axis D3
  // ==========================================
  initRadarChart() {
    const container = this.container.querySelector('#vitality-radar-d3-container');
    if (!container) return;
    container.innerHTML = '';

    const width = 160;
    const height = 145;
    const radius = Math.min(width, height) / 2 - 18;
    const center = { x: width / 2, y: height / 2 };

    const svg = d3.select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('class', 'radar-svg')
      .style('width', '100%')
      .style('height', '100%');

    const g = svg.append('g')
      .attr('transform', `translate(${center.x}, ${center.y})`);

    // Koncentryczne okręgi siatki radarowej (0.2, 0.4, 0.6, 0.8, 1.0)
    const levels = [0.25, 0.5, 0.75, 1.0];
    const totalAxes = this.radarAxes.length;
    const angleSlice = (Math.PI * 2) / totalAxes;

    levels.forEach(lvl => {
      const pts = [];
      for (let i = 0; i < totalAxes; i++) {
        const r = radius * lvl;
        const angle = i * angleSlice - Math.PI / 2;
        pts.push(`${r * Math.cos(angle)},${r * Math.sin(angle)}`);
      }
      g.append('polygon')
        .attr('points', pts.join(' '))
        .attr('class', 'radar-grid-ring')
        .attr('fill', 'none')
        .attr('stroke', 'rgba(255, 255, 255, 0.08)')
        .attr('stroke-width', 1);
    });

    // Promienie osi
    this.radarAxes.forEach((axis, i) => {
      const angle = i * angleSlice - Math.PI / 2;
      const x = radius * Math.cos(angle);
      const y = radius * Math.sin(angle);

      g.append('line')
        .attr('x1', 0)
        .attr('y1', 0)
        .attr('x2', x)
        .attr('y2', y)
        .attr('stroke', 'rgba(255, 255, 255, 0.12)')
        .attr('stroke-width', 1);

      // Etykieta osi
      const labelX = (radius + 12) * Math.cos(angle);
      const labelY = (radius + 10) * Math.sin(angle) + 3;

      g.append('text')
        .attr('x', labelX)
        .attr('y', labelY)
        .attr('text-anchor', 'middle')
        .attr('class', 'radar-axis-label')
        .attr('font-size', '7.5px')
        .attr('fill', axis.category === 'physics' ? '#f59e0b' : (axis.category === 'emotion' ? '#ec4899' : '#06b6d4'))
        .attr('font-family', 'monospace')
        .attr('font-weight', '700')
        .text(axis.label);
    });

    // Poligon danych witalności (będzie aktualizowany dynamicznie)
    this.radarPolygon = g.append('polygon')
      .attr('class', 'radar-data-polygon')
      .attr('fill', 'rgba(6, 182, 212, 0.22)')
      .attr('stroke', '#06b6d4')
      .attr('stroke-width', 1.8)
      .attr('stroke-linejoin', 'round');

    // Grupa punktów węzłowych
    this.radarDotsGroup = g.append('g').attr('class', 'radar-dots-group');
    this.radarRadius = radius;
    this.radarAngleSlice = angleSlice;
  }

  // ==========================================
  // 2. Real-Time Oscilloscope Chart D3
  // ==========================================
  initOscilloscopeChart() {
    const container = this.container.querySelector('#vitality-osc-d3-container');
    if (!container) return;
    container.innerHTML = '';

    const width = 190;
    const height = 145;
    const margin = { top: 12, right: 10, bottom: 18, left: 24 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(container)
      .append('svg')
      .attr('viewBox', `0 0 ${width} ${height}`)
      .attr('class', 'osc-svg')
      .style('width', '100%')
      .style('height', '100%');

    // Definiowanie gradientów dla wypełnienia obszarów
    const defs = svg.append('defs');
    const gradStress = defs.append('linearGradient')
      .attr('id', 'grad-stress')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '0%').attr('y2', '100%');
    gradStress.append('stop').attr('offset', '0%').attr('stop-color', '#f59e0b').attr('stop-opacity', 0.25);
    gradStress.append('stop').attr('offset', '100%').attr('stop-color', '#f59e0b').attr('stop-opacity', 0.0);

    const gradJoy = defs.append('linearGradient')
      .attr('id', 'grad-joy')
      .attr('x1', '0%').attr('y1', '0%')
      .attr('x2', '0%').attr('y2', '100%');
    gradJoy.append('stop').attr('offset', '0%').attr('stop-color', '#ec4899').attr('stop-opacity', 0.2);
    gradJoy.append('stop').attr('offset', '100%').attr('stop-color', '#ec4899').attr('stop-opacity', 0.0);

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left}, ${margin.top})`);

    // Linie siatki poziomej (0.0, 0.5, 1.0)
    [0, 0.5, 1.0].forEach(val => {
      const y = innerH * (1 - val);
      g.append('line')
        .attr('x1', 0)
        .attr('y1', y)
        .attr('x2', innerW)
        .attr('y2', y)
        .attr('stroke', 'rgba(255, 255, 255, 0.07)')
        .attr('stroke-dasharray', '2,2');

      g.append('text')
        .attr('x', -4)
        .attr('y', y + 3)
        .attr('text-anchor', 'end')
        .attr('font-size', '7.5px')
        .attr('fill', '#64748b')
        .attr('font-family', 'monospace')
        .text(val === 1 ? '1.0' : (val === 0.5 ? '0.5' : '0'));
    });

    // Ścieżki obszaru i linii dla stresu
    this.oscAreaStress = g.append('path')
      .attr('fill', 'url(#grad-stress)');

    this.oscLineStress = g.append('path')
      .attr('fill', 'none')
      .attr('stroke', '#f59e0b')
      .attr('stroke-width', 1.6);

    // Ścieżki obszaru i linii dla witalności emocji
    this.oscAreaJoy = g.append('path')
      .attr('fill', 'url(#grad-joy)');

    this.oscLineJoy = g.append('path')
      .attr('fill', 'none')
      .attr('stroke', '#ec4899')
      .attr('stroke-width', 1.6);

    // Etykieta czasu osi X
    g.append('text')
      .attr('x', innerW)
      .attr('y', innerH + 12)
      .attr('text-anchor', 'end')
      .attr('font-size', '7.5px')
      .attr('fill', '#64748b')
      .attr('font-family', 'monospace')
      .text('CZAS T (LIVE)');

    this.oscInnerW = innerW;
    this.oscInnerH = innerH;
  }

  // ==========================================
  // 3. Pętla Renderowania D3 i Aktualizacji
  // ==========================================
  startLoop() {
    const tick = (now) => {
      if (now - this.lastRenderTime >= this.renderInterval) {
        this.lastRenderTime = now;
        this.updateDataViews();
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  updateDataViews() {
    if (!this.isMounted) return;
    const snapshot = vitalityEngine.getSnapshot();
    const history = vitalityEngine.getHistory();

    // 1. Aktualizacja kafelków wskaźników
    const valStress = this.container.querySelector('#v-val-stress');
    if (valStress) valStress.textContent = snapshot.physics.overallStress.toFixed(2);

    const valJoy = this.container.querySelector('#v-val-joy');
    if (valJoy) valJoy.textContent = `${Math.round(snapshot.emotion.joy * 100)}%`;

    const valFps = this.container.querySelector('#v-val-fps');
    if (valFps) valFps.textContent = `${snapshot.performance.fps} FPS`;

    const valStrands = this.container.querySelector('#v-val-strands');
    if (valStrands) valStrands.textContent = `${snapshot.performance.strands > 20000 ? '60k' : '18k'} STRANDS`;

    const footGpu = this.container.querySelector('#v-foot-gpu');
    if (footGpu) footGpu.textContent = snapshot.performance.gpuMode;

    const footMs = this.container.querySelector('#v-foot-ms');
    if (footMs) footMs.textContent = `${snapshot.performance.frameTimeMs} ms`;

    const footEmp = this.container.querySelector('#v-foot-empathy');
    if (footEmp) footEmp.textContent = `${Math.round(snapshot.emotion.empathy * 100)} / 100`;

    // 2. Aktualizacja Radaru D3
    this.updateRadar(snapshot);

    // 3. Aktualizacja Oscyloskopu D3
    this.updateOscilloscope(history);
  }

  updateRadar(snapshot) {
    if (!this.radarPolygon || !this.radarRadius) return;

    // Odczytaj wartości z osi
    const values = this.radarAxes.map(axis => {
      let v = 0.5;
      if (axis.key === 'verletStrain') v = snapshot.physics.verletStrain;
      else if (axis.key === 'inertiaForce') v = snapshot.physics.inertiaForce;
      else if (axis.key === 'joy') v = snapshot.emotion.joy;
      else if (axis.key === 'liveliness') v = snapshot.emotion.liveliness;
      else if (axis.key === 'calm') v = snapshot.emotion.calm;
      else if (axis.key === 'frameStability') v = snapshot.performance.frameStability;
      return Math.min(1.0, Math.max(0.05, v));
    });

    const pts = [];
    const dotsData = [];

    values.forEach((val, i) => {
      const r = this.radarRadius * val;
      const angle = i * this.radarAngleSlice - Math.PI / 2;
      const x = r * Math.cos(angle);
      const y = r * Math.sin(angle);
      pts.push(`${x},${y}`);
      dotsData.push({ x, y, category: this.radarAxes[i].category });
    });

    // Płynna aktualizacja punktów poligonu
    this.radarPolygon.attr('points', pts.join(' '));

    // Węzły danych (kropki)
    if (this.radarDotsGroup) {
      const dots = this.radarDotsGroup.selectAll('circle')
        .data(dotsData);

      dots.enter()
        .append('circle')
        .attr('r', 2.5)
        .merge(dots)
        .attr('cx', d => d.x)
        .attr('cy', d => d.y)
        .attr('fill', d => d.category === 'physics' ? '#f59e0b' : (d.category === 'emotion' ? '#ec4899' : '#06b6d4'))
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 0.8);

      dots.exit().remove();
    }
  }

  updateOscilloscope(history) {
    if (!this.oscLineStress || !this.oscInnerW || history.length < 2) return;

    // Próbkuj do 40 ostatnich punktów
    const displayData = history.slice(-40);
    const n = displayData.length;

    const xScale = d3.scaleLinear()
      .domain([0, Math.max(39, n - 1)])
      .range([0, this.oscInnerW]);

    const yScale = d3.scaleLinear()
      .domain([0, 1.0])
      .range([this.oscInnerH, 0]);

    // Generatory linii D3
    const lineStress = d3.line()
      .x((_, i) => xScale(i))
      .y(d => yScale(d.physics.overallStress))
      .curve(d3.curveMonotoneX);

    const areaStress = d3.area()
      .x((_, i) => xScale(i))
      .y0(this.oscInnerH)
      .y1(d => yScale(d.physics.overallStress))
      .curve(d3.curveMonotoneX);

    const lineJoy = d3.line()
      .x((_, i) => xScale(i))
      .y(d => yScale(d.emotion.overallVitality))
      .curve(d3.curveMonotoneX);

    const areaJoy = d3.area()
      .x((_, i) => xScale(i))
      .y0(this.oscInnerH)
      .y1(d => yScale(d.emotion.overallVitality))
      .curve(d3.curveMonotoneX);

    this.oscLineStress.attr('d', lineStress(displayData));
    this.oscAreaStress.attr('d', areaStress(displayData));
    this.oscLineJoy.attr('d', lineJoy(displayData));
    this.oscAreaJoy.attr('d', areaJoy(displayData));
  }

  destroy() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
    }
    this.isMounted = false;
  }
}
