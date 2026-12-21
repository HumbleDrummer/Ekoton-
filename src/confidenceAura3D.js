import * as THREE from 'three';

/**
 * 3D Świecąca Aura Cząsteczek Pewności Neuro-Głosu (Confidence Aura 3D)
 * Zero-GC shader punktów orbitujący wokół Ekotone, pulsujący w dokładnej synchronizacji
 * z metryką pewności siebie Neuro-Głosu i częstotliwością interakcji użytkownika.
 */
/** @param {any} scene */
export function createConfidenceAura3D(scene) {
  const PARTICLE_COUNT = 96;
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  const seeds = new Float32Array(PARTICLE_COUNT);
  const shells = new Float32Array(PARTICLE_COUNT);
  const sizes = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    // Rozkład sferyczno-toroidalny wokół korpusu Ekotone
    const phi = Math.acos(1 - (2 * (i + 0.5)) / PARTICLE_COUNT);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;
    const radius = 1.05 + (i % 4) * 0.16;

    positions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    positions[i * 3 + 1] = Math.cos(phi) * radius * 0.72 + 0.12;
    positions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

    seeds[i] = (i * 0.6180339) % 1.0;
    shells[i] = 0.85 + (i % 3) * 0.25;
    sizes[i] = 16.0 + (i % 5) * 4.5;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('aShell', new THREE.BufferAttribute(shells, 1));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

  const uniforms = {
    uTime: { value: 0.0 },
    uPulsePhase: { value: 0.0 },
    uConfidence: { value: 0.22 },
    uSpeakingBoost: { value: 0.0 },
    uVisemeLevel: { value: 0.0 },
    uSleepDim: { value: 0.0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    uColorLow: { value: new THREE.Color('#34d399') },
    uColorHigh: { value: new THREE.Color('#fbbf24') }
  };

  const _targetColorLow = new THREE.Color('#34d399');
  const _targetColorHigh = new THREE.Color('#fbbf24');

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSeed;
      attribute float aShell;
      attribute float aSize;

      uniform float uTime;
      uniform float uPulsePhase;
      uniform float uConfidence;
      uniform float uSpeakingBoost;
      uniform float uVisemeLevel;
      uniform float uSleepDim;
      uniform float uPixelRatio;

      varying float vPulse;
      varying float vSeed;
      varying float vConfidence;

      void main() {
        vSeed = aSeed;
        vConfidence = uConfidence;

        float orbitSpeed = 0.22 + uConfidence * 0.75 + uSpeakingBoost * 0.35 + uVisemeLevel * 0.28;
        float angle = uTime * orbitSpeed * aShell + aSeed * 6.28318;
        float cs = cos(angle);
        float sn = sin(angle);

        vec3 p = position;
        float rx = p.x * cs - p.z * sn;
        float rz = p.x * sn + p.z * cs;
        p.x = rx;
        p.z = rz;

        float voiceRipple = sin(uTime * 11.0 + aSeed * 12.56637) * uVisemeLevel * 0.28;
        float localPulse = clamp(0.5 + 0.5 * sin(uPulsePhase + aSeed * 2.2) + voiceRipple, 0.0, 1.35);
        vPulse = localPulse;

        float radialExpand = 1.0 + (localPulse - 0.5) * (0.08 + uConfidence * 0.16 + uSpeakingBoost * 0.14 + uVisemeLevel * 0.20);
        p *= radialExpand;
        p.y += sin(uTime * 1.4 + aSeed * 6.28318) * (0.05 + uConfidence * 0.08 + uVisemeLevel * 0.06);

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float activeScale = (0.72 + uConfidence * 0.65 + uSpeakingBoost * 0.35 + uVisemeLevel * 0.42) * (1.0 - uSleepDim * 0.55);
        float pointScale = aSize * activeScale * (0.85 + localPulse * 0.45) * uPixelRatio;
        gl_PointSize = clamp(pointScale / max(0.8, -mvPosition.z), 2.0, 44.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColorLow;
      uniform vec3 uColorHigh;
      uniform float uSpeakingBoost;
      uniform float uVisemeLevel;
      uniform float uSleepDim;

      varying float vPulse;
      varying float vSeed;
      varying float vConfidence;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float dist = length(uv);
        if (dist > 0.5) discard;

        float core = exp(-dist * dist * 22.0);
        float halo = smoothstep(0.5, 0.0, dist);
        float glow = halo * 0.45 + core * 0.85;

        float warmMix = clamp(smoothstep(0.35, 0.98, vConfidence + uVisemeLevel * 0.25) * (0.35 + 0.65 * vSeed), 0.0, 1.0);
        vec3 baseCol = mix(uColorLow, uColorHigh, warmMix);
        vec3 finalCol = mix(baseCol, vec3(1.0), core * (0.52 + uVisemeLevel * 0.22));

        float alpha = glow * (0.28 + vConfidence * 0.46 + uSpeakingBoost * 0.22 + uVisemeLevel * 0.16) * (0.65 + vPulse * 0.35);
        alpha *= (1.0 - uSleepDim * 0.6);

        gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.92));
      }
    `
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'NeuroConfidenceAura3D';
  points.frustumCulled = false;
  scene.add(points);

  let smoothedConfidence = 0.22;
  let smoothedSpeak = 0.0;
  let smoothedViseme = 0.0;
  let pulsePhase = 0.0;
  let elapsed = 0.0;

  /**
   * @param {string | number} [lowHex]
   * @param {string | number} [highHex]
   */
  function setPalette(lowHex, highHex) {
    if (lowHex) _targetColorLow.set(lowHex);
    if (highHex) _targetColorHigh.set(highHex);
  }

  /**
   * @param {number} dt
   * @param {any} creaturePos
   * @param {number} creatureScale
   * @param {{ confidenceLevel?: number; pulseHz?: number } | null | undefined} confidenceMetrics
   * @param {boolean} [isSpeaking]
   * @param {boolean} [isSleeping]
   * @param {number} [pixelRatio]
   * @param {number} [visemeLevel]
   */
  function update(dt, creaturePos, creatureScale, confidenceMetrics, isSpeaking = false, isSleeping = false, pixelRatio = 1, visemeLevel = 0.0) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
    elapsed += safeDt;

    const targetConf = confidenceMetrics?.confidenceLevel ?? 0.22;
    const pulseHz = confidenceMetrics?.pulseHz ?? 1.0;

    smoothedConfidence = THREE.MathUtils.damp(smoothedConfidence, targetConf, 4.5, safeDt);
    smoothedSpeak = THREE.MathUtils.damp(smoothedSpeak, isSpeaking ? 1.0 : 0.0, 6.0, safeDt);
    smoothedViseme = THREE.MathUtils.damp(smoothedViseme, Math.max(0, Math.min(1.2, Number(visemeLevel) || 0)), 14.0, safeDt);

    const colorBlend = 1.0 - Math.exp(-3.5 * safeDt);
    uniforms.uColorLow.value.lerp(_targetColorLow, colorBlend);
    uniforms.uColorHigh.value.lerp(_targetColorHigh, colorBlend);

    pulsePhase += safeDt * (pulseHz + smoothedViseme * 0.8) * Math.PI * 2.0;

    if (creaturePos) {
      points.position.copy(creaturePos);
    }
    const s = Math.max(0.15, creatureScale || 1.0);
    points.scale.setScalar(s);

    uniforms.uTime.value = elapsed;
    uniforms.uPulsePhase.value = pulsePhase;
    uniforms.uConfidence.value = smoothedConfidence;
    uniforms.uSpeakingBoost.value = smoothedSpeak;
    uniforms.uVisemeLevel.value = smoothedViseme;
    uniforms.uSleepDim.value = THREE.MathUtils.damp(uniforms.uSleepDim.value, isSleeping ? 1.0 : 0.0, 3.0, safeDt);
    uniforms.uPixelRatio.value = pixelRatio;
  }

  /** @param {boolean} visible */
  function setVisible(visible) {
    points.visible = Boolean(visible);
  }

  function dispose() {
    scene.remove(points);
    geometry.dispose();
    material.dispose();
  }

  return {
    points,
    setPalette,
    update,
    setVisible,
    dispose
  };
}
