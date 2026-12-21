import * as THREE from 'three';

/**
 * Creates the Cosmic Stardust Companion ("Gwiezdny Pływak"):
 * An ethereal celestial companion entity that floats in zero-gravity
 * alongside Ekotone in the Multiverse, interacting with his purr,
 * joy, and cosmic sleep state.
 * @param {any} scene
 */
export function createCosmicCompanion(scene) {
  const root = new THREE.Group();
  root.name = 'CosmicCompanion';
  root.visible = false; // Enabled in Multiverse environment or via toggle
  scene.add(root);

  // 1. Glowing Core (soft radiant stardust entity)
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#e0f2fe'),
    wireframe: false
  });
  const coreGeo = new THREE.SphereGeometry(0.075, 18, 14);
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  root.add(coreMesh);

  // 2. Translucent Pulsing Plasma Aura
  const auraMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const auraGeo = new THREE.SphereGeometry(0.14, 20, 16);
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  root.add(auraMesh);

  // 3. Second Golden Corona Aura
  const goldenCoronaMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fbbf24'),
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const goldenCoronaGeo = new THREE.SphereGeometry(0.22, 18, 14);
  const goldenCoronaMesh = new THREE.Mesh(goldenCoronaGeo, goldenCoronaMat);
  root.add(goldenCoronaMesh);

  // 4. Ethereal Halo Ring
  const haloMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fef08a'),
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  const haloGeo = new THREE.RingGeometry(0.16, 0.23, 32);
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.rotation.x = Math.PI * 0.42;
  root.add(haloMesh);

  // 5. Orbiting Satellites (two tiny spark motes)
  const satMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff')
  });
  const satGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const sat1 = new THREE.Mesh(satGeo, satMat);
  const sat2 = new THREE.Mesh(satGeo, satMat);
  root.add(sat1);
  root.add(sat2);

  // 6. Stardust Particle Trail (zero-G ribbon trail)
  const TRAIL_COUNT = 36;
  const trailPositions = new Float32Array(TRAIL_COUNT * 3);
  const trailColors = new Float32Array(TRAIL_COUNT * 3);
  /** @type {any[]} */
  const trailHistory = [];

  for (let i = 0; i < TRAIL_COUNT; i++) {
    trailHistory.push(new THREE.Vector3(0, 0, 0));
    const c = new THREE.Color().setHSL(0.55 + i * 0.005, 0.85, 0.75);
    trailColors[i * 3] = c.r;
    trailColors[i * 3 + 1] = c.g;
    trailColors[i * 3 + 2] = c.b;
  }

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));

  // Procedural soft circle sprite for particles
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 32;
  spriteCanvas.height = 32;
  const ctx = spriteCanvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.4, 'rgba(125, 211, 252, 0.7)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  const sparkTex = new THREE.CanvasTexture(spriteCanvas);

  const trailMat = new THREE.PointsMaterial({
    size: 0.09,
    vertexColors: true,
    map: sparkTex,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  const trailPoints = new THREE.Points(trailGeo, trailMat);
  scene.add(trailPoints);

  // Orbit & interaction state
  let orbitAngle = 0.0;
  let targetOrbitRadius = 1.95;
  let currentOrbitRadius = 1.95;
  let companionMood = 0.0;
  let isSleep = false;
  const currentPos = new THREE.Vector3(0, 1, 0);

  /** @param {boolean} v */
  function setVisible(v) {
    root.visible = Boolean(v);
    trailPoints.visible = Boolean(v);
  }

  /** @param {boolean} sleeping */
  function setSleepMode(sleeping) {
    isSleep = Boolean(sleeping);
  }

  /**
   * @param {number} dt
   * @param {number} time
   * @param {{ x: number, y: number, z: number } | null | undefined} creatureCenterPos
   * @param {boolean} [isPetting]
   * @param {number} [boopShockwave]
   */
  function update(dt, time, creatureCenterPos, isPetting, boopShockwave = 0) {
    if (!root.visible) return;

    const safeDt = Math.min(Math.max(dt, 0.001), 0.033);

    // React to petting and boop: floats closer, twirls, pulses
    if (isPetting || boopShockwave > 0.1) {
      targetOrbitRadius = 1.35;
      companionMood = Math.min(1.0, companionMood + safeDt * 3.5);
    } else if (isSleep) {
      targetOrbitRadius = 0.85;
      companionMood *= Math.exp(-safeDt * 0.8);
    } else {
      targetOrbitRadius = 2.05 + Math.sin(time * 0.6) * 0.35;
      companionMood *= Math.exp(-safeDt * 1.5);
    }

    currentOrbitRadius = THREE.MathUtils.damp(currentOrbitRadius, targetOrbitRadius, 4.5, safeDt);

    // Orbit around creature center in 3D
    const orbitSpeed = isSleep ? 0.35 : (0.75 + companionMood * 0.85);
    orbitAngle += safeDt * orbitSpeed;

    const ox = Math.cos(orbitAngle) * currentOrbitRadius;
    const oz = Math.sin(orbitAngle) * currentOrbitRadius;
    const oy = isSleep
      ? (0.85 + Math.sin(time * 1.2) * 0.05)
      : (0.35 + Math.sin(time * 1.8 + orbitAngle) * 0.45 + (companionMood * 0.25));

    const cx = creatureCenterPos ? creatureCenterPos.x : 0;
    const cy = creatureCenterPos ? creatureCenterPos.y : 0;
    const cz = creatureCenterPos ? creatureCenterPos.z : 0;

    currentPos.set(cx + ox, cy + oy, cz + oz);
    root.position.copy(currentPos);

    // Pulsing aura scaling
    const pulse = Math.sin(time * 4.2) * 0.12 + companionMood * 0.28;
    auraMesh.scale.setScalar(1.0 + pulse);
    goldenCoronaMesh.scale.setScalar(1.0 + Math.cos(time * 3.4) * 0.15 + companionMood * 0.35);
    haloMesh.rotation.z += safeDt * 1.5;

    // Satellites orbiting around the companion core
    const satAngle = time * 3.8;
    sat1.position.set(Math.cos(satAngle) * 0.25, Math.sin(satAngle * 0.8) * 0.12, Math.sin(satAngle) * 0.25);
    sat2.position.set(Math.cos(satAngle + Math.PI) * 0.25, -Math.sin(satAngle * 0.8) * 0.12, Math.sin(satAngle + Math.PI) * 0.25);

    // Update stardust particle trail
    for (let i = TRAIL_COUNT - 1; i > 0; i--) {
      trailHistory[i].copy(trailHistory[i - 1]);
    }
    trailHistory[0].copy(currentPos);

    const posArr = trailGeo.attributes.position.array;
    for (let i = 0; i < TRAIL_COUNT; i++) {
      posArr[i * 3] = trailHistory[i].x;
      posArr[i * 3 + 1] = trailHistory[i].y;
      posArr[i * 3 + 2] = trailHistory[i].z;
    }
    trailGeo.attributes.position.needsUpdate = true;
  }

  function toggleVisible() {
    const next = !root.visible;
    setVisible(next);
    return next;
  }

  return {
    root,
    setVisible,
    toggleVisible,
    setSleepMode,
    update,
    isVisible: () => root.visible,
    getCorePosition: () => currentPos,
    triggerCosmicDance: () => {
      // Companion spins faster and bursts with golden-blue cosmic dust during salto
      companionMood = 1.0;
      targetOrbitRadius = 1.35;
    }
  };
}

