// Quantum3DBridge — Most Splątania Bella 3D (Ekotone ↔ Puffik) i Halo Fazowe QPU
// Zero-GC aktualizacja buforów geometrii w głównej pętli animate().

import * as THREE from 'three';

const TETHER_SEGMENTS = 28;
const PARTICLE_COUNT = 10;

/** @param {any} scene */
export function createQuantum3DBridge(scene) {
  const group = new THREE.Group();
  group.name = 'EkotoneQuantum3DBridge';
  group.visible = false;
  scene.add(group);

  // 1. Świetlista krzywa Beziera między Ekotone i Puffikiem
  const linePositions = new Float32Array((TETHER_SEGMENTS + 1) * 3);
  const lineGeom = new THREE.BufferGeometry();
  lineGeom.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));

  const lineMat = new THREE.LineBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const tetherLine = new THREE.Line(lineGeom, lineMat);
  tetherLine.frustumCulled = false;
  group.add(tetherLine);

  // 2. Fotony splątane podróżujące wzdłuż nici Bella
  const particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  const particleGeom = new THREE.BufferGeometry();
  particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));

  const particleMat = new THREE.PointsMaterial({
    color: 0xf59e0b,
    size: 0.085,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const particlePoints = new THREE.Points(particleGeom, particleMat);
  particlePoints.frustumCulled = false;
  group.add(particlePoints);

  // 3. Kwantowe Halo Fazowe wokół Ekotone
  const RING_PTS = 48;
  const ringPositions = new Float32Array(RING_PTS * 3);
  for (let i = 0; i < RING_PTS; i++) {
    const a = (i / RING_PTS) * Math.PI * 2;
    ringPositions[i * 3] = Math.cos(a) * 1.18;
    ringPositions[i * 3 + 1] = 0;
    ringPositions[i * 3 + 2] = Math.sin(a) * 1.18;
  }
  const ringGeom = new THREE.BufferGeometry();
  ringGeom.setAttribute('position', new THREE.BufferAttribute(ringPositions, 3));
  const ringMat = new THREE.LineBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const phaseRing = new THREE.LineLoop(ringGeom, ringMat);
  phaseRing.frustumCulled = false;
  group.add(phaseRing);

  // 4. Skorelowane halo fazowe wokół Puffika (kubit q1)
  const ringMatPuffik = new THREE.LineBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const phaseRingPuffik = new THREE.LineLoop(ringGeom, ringMatPuffik);
  phaseRingPuffik.scale.setScalar(0.62);
  phaseRingPuffik.frustumCulled = false;
  group.add(phaseRingPuffik);

  const midTmp = new THREE.Vector3();

  /**
   * @param {any} telemetry
   * @param {number} defaultHex
   */
  function resolveStateHex(telemetry, defaultHex) {
    if (telemetry.healthStatus === 'DECOHERING') return 0xef4444;
    if (telemetry.collapsed && telemetry.collapseOutcome) {
      return telemetry.collapseOutcome[0] === '1' ? 0xf59e0b : 0x06b6d4;
    }
    if (telemetry.recentCollapse || (telemetry.collapsePulse || 0) > 0.2) return 0xf59e0b;
    return defaultHex;
  }

  /**
   * @param {number} dt
   * @param {number} elapsedTime
   * @param {any} ekotonePos
   * @param {any} puffikPos
   * @param {boolean} puffikVisible
   * @param {any} telemetry
   */
  function update(dt, elapsedTime, ekotonePos, puffikPos, puffikVisible, telemetry) {
    if (!telemetry || !ekotonePos) {
      group.visible = false;
      return;
    }

    const sym = telemetry.symbiosis || {};
    const ent = Number(telemetry.entanglement) || 0;
    const simOn = Boolean(telemetry.furSimActive);
    const collapsePulse = Number(telemetry.collapsePulse) || 0;
    const showTether = Boolean(
      sym.bellTether3D &&
      puffikVisible &&
      puffikPos &&
      (ent > 0.05 || telemetry.recentCollapse || (simOn && telemetry.furSimRegime !== 'rabi_superposition'))
    );
    const showRing = Boolean(sym.furModulation && (simOn || ent > 0.1 || telemetry.recentCollapse));

    if (!showTether && !showRing) {
      group.visible = false;
      return;
    }

    group.visible = true;

    // Aktualizacja pierścienia fazowego wokół Ekotone (kubit q0)
    phaseRing.visible = showRing;
    if (showRing) {
      phaseRing.position.copy(ekotonePos);
      phaseRing.position.y += 0.08;
      phaseRing.rotation.y = elapsedTime * (0.45 + ent * 1.4) + (telemetry.phaseRad || 0);
      phaseRing.rotation.x = Math.sin(elapsedTime * 0.9 + (telemetry.phaseRad || 0) * 0.25) * 0.24;
      const scalePulse = 1.0 + collapsePulse * 0.28 + Math.sin(elapsedTime * 3.0) * 0.03 * (telemetry.superposition || 0);
      phaseRing.scale.setScalar(scalePulse);
      const pulse = telemetry.recentCollapse ? Math.min(0.95, 0.52 + collapsePulse * 0.45) : (simOn ? 0.34 + ent * 0.45 : 0.22 + ent * 0.42);
      ringMat.opacity = pulse;
      ringMat.color.setHex(resolveStateHex(telemetry, 0x22d3ee));
    }

    // Aktualizacja pierścienia fazowego wokół Puffika (kubit q1)
    const showPuffikRing = Boolean(showRing && puffikVisible && puffikPos);
    phaseRingPuffik.visible = showPuffikRing;
    if (showPuffikRing) {
      phaseRingPuffik.position.copy(puffikPos);
      phaseRingPuffik.position.y += 0.06;
      phaseRingPuffik.rotation.y = -elapsedTime * (0.55 + ent * 1.4) + (telemetry.phaseRad1 || 0);
      phaseRingPuffik.rotation.x = -Math.sin(elapsedTime * 0.9 + (telemetry.phaseRad1 || 0) * 0.25) * 0.24;
      phaseRingPuffik.scale.setScalar(0.62 * (1.0 + collapsePulse * 0.32));
      ringMatPuffik.opacity = telemetry.recentCollapse ? Math.min(0.95, 0.48 + collapsePulse * 0.45) : 0.28 + ent * 0.42;
      const q1Hex = telemetry.collapsed && telemetry.collapseOutcome && telemetry.collapseOutcome.length > 1
        ? (telemetry.collapseOutcome[1] === '1' ? 0xf59e0b : 0x06b6d4)
        : resolveStateHex(telemetry, 0xf59e0b);
      ringMatPuffik.color.setHex(q1Hex);
    }

    // Aktualizacja łuku Bella łączącego Ekotone z Puffikiem
    tetherLine.visible = showTether;
    particlePoints.visible = showTether;
    if (showTether) {
      midTmp.addVectors(ekotonePos, puffikPos).multiplyScalar(0.5);
      midTmp.y += 0.55 + Math.sin(elapsedTime * 2.4 + (telemetry.phaseRad || 0) * 0.4) * 0.14;

      const linePosAttr = lineGeom.getAttribute('position');
      for (let i = 0; i <= TETHER_SEGMENTS; i++) {
        const s = i / TETHER_SEGMENTS;
        const inv = 1 - s;
        const wave = simOn ? Math.sin(s * Math.PI * 3.0 + (telemetry.phaseRad || 0) * 2.0) * 0.045 * (telemetry.superposition || 0) : 0;
        const x = inv * inv * ekotonePos.x + 2 * inv * s * midTmp.x + s * s * puffikPos.x;
        const y = inv * inv * (ekotonePos.y + 0.15) + 2 * inv * s * midTmp.y + s * s * (puffikPos.y + 0.1) + wave;
        const z = inv * inv * ekotonePos.z + 2 * inv * s * midTmp.z + s * s * puffikPos.z;
        linePosAttr.setXYZ(i, x, y, z);
      }
      linePosAttr.needsUpdate = true;
      lineMat.opacity = Math.min(0.98, 0.35 + ent * 0.55 + collapsePulse * 0.42);
      lineMat.color.setHex(resolveStateHex(telemetry, 0x06b6d4));

      const ptPosAttr = particleGeom.getAttribute('position');
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const s = ((i / PARTICLE_COUNT) + elapsedTime * (0.45 + ent * 0.55)) % 1.0;
        const inv = 1 - s;
        const x = inv * inv * ekotonePos.x + 2 * inv * s * midTmp.x + s * s * puffikPos.x;
        const y = inv * inv * (ekotonePos.y + 0.15) + 2 * inv * s * midTmp.y + s * s * (puffikPos.y + 0.1);
        const z = inv * inv * ekotonePos.z + 2 * inv * s * midTmp.z + s * s * puffikPos.z;
        ptPosAttr.setXYZ(i, x, y, z);
      }
      ptPosAttr.needsUpdate = true;
      particleMat.color.setHex(telemetry.healthStatus === 'DECOHERING' ? 0xef4444 : 0xf59e0b);
    }
  }

  function dispose() {
    scene.remove(group);
    lineGeom.dispose();
    lineMat.dispose();
    particleGeom.dispose();
    particleMat.dispose();
    ringGeom.dispose();
    ringMat.dispose();
    ringMatPuffik.dispose();
  }

  return {
    update,
    dispose
  };
}
