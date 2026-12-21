// @ts-nocheck -- TODO: migrate to strict checkJs
import * as THREE from 'three';
import {
  SHELL_VERTEX_SHADER,
  SHELL_FRAGMENT_SHADER,
  STRAND_VERTEX_SHADER,
  STRAND_FRAGMENT_SHADER
} from './furShaders.js';

const MINI_SHELL_COUNT = 20;
const MINI_PERF_SHELL_COUNT = 12;
const MINI_STRAND_COUNT = 7500;
const MINI_PERF_STRAND_COUNT = 3200;
const SPARK_COUNT = 18;

const FORMATION_MODES = ['free', 'close', 'hand_guide'];

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpGazeLocal = new THREE.Vector3();
const _tmpColorIris = new THREE.Color();
const _tmpColorGlow = new THREE.Color();
const _tmpColorBlush = new THREE.Color();

export const PUFFIK_EYE_MOODS = Object.freeze([
  'auto',
  'calm',
  'happy',
  'curious',
  'listening',
  'thinking',
  'excited',
  'sleepy',
  'surprised'
]);

const EYE_MOOD_PRESETS = Object.freeze({
  calm: {
    label: 'Spokojny Szafir',
    variant: 'calm',
    irisTint: '#7dd3fc',
    glowColor: '#0ea5e9',
    glowOpacity: 0.24,
    pupilScale: 0.86,
    starOpacity: 0.14,
    lidBias: 0.0,
    browRaise: 0.0,
    browTilt: 0.14,
    blushColor: '#38bdf8',
    blushBoost: 0.0
  },
  happy: {
    label: 'Radosne Iskry',
    variant: 'radiant',
    irisTint: '#bae6fd',
    glowColor: '#38bdf8',
    glowOpacity: 0.56,
    pupilScale: 1.04,
    starOpacity: 0.92,
    lidBias: 0.24,
    browRaise: 0.014,
    browTilt: 0.22,
    blushColor: '#f472b6',
    blushBoost: 0.26
  },
  curious: {
    label: 'Ciekawy Błysk',
    variant: 'radiant',
    irisTint: '#a5f3fc',
    glowColor: '#22d3ee',
    glowOpacity: 0.44,
    pupilScale: 1.08,
    starOpacity: 0.48,
    lidBias: -0.06,
    browRaise: 0.018,
    browTilt: 0.04,
    blushColor: '#38bdf8',
    blushBoost: 0.08
  },
  listening: {
    label: 'Nasłuch Głosu',
    variant: 'listening',
    irisTint: '#67e8f9',
    glowColor: '#06b6d4',
    glowOpacity: 0.68,
    pupilScale: 1.18,
    starOpacity: 0.62,
    lidBias: -0.10,
    browRaise: 0.022,
    browTilt: 0.02,
    blushColor: '#22d3ee',
    blushBoost: 0.18
  },
  thinking: {
    label: 'Rezonans Myśli AI',
    variant: 'thinking',
    irisTint: '#fde68a',
    glowColor: '#f59e0b',
    glowOpacity: 0.72,
    pupilScale: 0.76,
    starOpacity: 0.55,
    lidBias: 0.08,
    browRaise: 0.012,
    browTilt: -0.10,
    blushColor: '#fbbf24',
    blushBoost: 0.14
  },
  excited: {
    label: 'Zachwyt & Piruet',
    variant: 'radiant',
    irisTint: '#e0f2fe',
    glowColor: '#34d399',
    glowOpacity: 0.78,
    pupilScale: 1.14,
    starOpacity: 1.0,
    lidBias: 0.16,
    browRaise: 0.026,
    browTilt: 0.26,
    blushColor: '#fb7185',
    blushBoost: 0.34
  },
  sleepy: {
    label: 'Zmierzch & Drzemka',
    variant: 'calm',
    irisTint: '#38bdf8',
    glowColor: '#0369a1',
    glowOpacity: 0.14,
    pupilScale: 1.12,
    starOpacity: 0.0,
    lidBias: 0.85,
    browRaise: -0.016,
    browTilt: 0.06,
    blushColor: '#60a5fa',
    blushBoost: -0.08
  },
  surprised: {
    label: 'Zaskoczenie (Boop!)',
    variant: 'listening',
    irisTint: '#f0f9ff',
    glowColor: '#7dd3fc',
    glowOpacity: 0.82,
    pupilScale: 0.64,
    starOpacity: 0.88,
    lidBias: -0.14,
    browRaise: 0.030,
    browTilt: 0.0,
    blushColor: '#f472b6',
    blushBoost: 0.30
  }
});

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

function normalize3(x, y, z) {
  const l = Math.sqrt(x * x + y * y + z * z) || 1.0;
  return [x / l, y / l, z / l];
}

function stepSecondOrderSpring(spring, target, stiffness, damping, dt) {
  const accel = (target - spring.pos) * stiffness - spring.vel * damping;
  spring.vel += accel * dt;
  spring.pos += spring.vel * dt;
  return spring.pos;
}

function createContactShadowTexture() {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0.0, 'rgba(8, 12, 26, 0.56)');
    grad.addColorStop(0.5, 'rgba(8, 12, 26, 0.24)');
    grad.addColorStop(1.0, 'rgba(8, 12, 26, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

function createSapphireIrisTextureVariant(variant = 'calm') {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createRadialGradient(64, 64, 12, 64, 64, 62);
    if (variant === 'radiant') {
      grad.addColorStop(0.0, '#e0f2fe');
      grad.addColorStop(0.24, '#7dd3fc');
      grad.addColorStop(0.58, '#0ea5e9');
      grad.addColorStop(0.88, '#0369a1');
      grad.addColorStop(1.0, '#041426');
    } else if (variant === 'listening') {
      grad.addColorStop(0.0, '#cffafe');
      grad.addColorStop(0.26, '#22d3ee');
      grad.addColorStop(0.62, '#0284c7');
      grad.addColorStop(0.9, '#0e7490');
      grad.addColorStop(1.0, '#041426');
    } else if (variant === 'thinking') {
      grad.addColorStop(0.0, '#fef3c7');
      grad.addColorStop(0.26, '#38bdf8');
      grad.addColorStop(0.58, '#0284c7');
      grad.addColorStop(0.84, '#f59e0b');
      grad.addColorStop(1.0, '#041426');
    } else {
      grad.addColorStop(0.0, '#bae6fd');
      grad.addColorStop(0.28, '#38bdf8');
      grad.addColorStop(0.66, '#0284c7');
      grad.addColorStop(0.92, '#075985');
      grad.addColorStop(1.0, '#041426');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Iris radial crystal fibers
    ctx.strokeStyle = variant === 'thinking'
      ? 'rgba(253, 230, 138, 0.44)'
      : 'rgba(224, 242, 254, 0.42)';
    ctx.lineWidth = variant === 'radiant' ? 1.9 : 1.5;
    const rays = variant === 'listening' ? 36 : 28;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 16, 64 + Math.sin(a) * 16);
      ctx.lineTo(64 + Math.cos(a) * 57, 64 + Math.sin(a) * 57);
      ctx.stroke();
    }

    // Inner crystal ring highlight for radiant/listening/thinking
    if (variant !== 'calm') {
      ctx.beginPath();
      ctx.arc(64, 64, 41, 0, Math.PI * 2);
      ctx.strokeStyle = variant === 'thinking'
        ? 'rgba(251, 191, 36, 0.65)'
        : 'rgba(186, 230, 253, 0.52)';
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

function createStarSparkleTexture() {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(32, 4);
    ctx.quadraticCurveTo(35, 29, 60, 32);
    ctx.quadraticCurveTo(35, 35, 32, 60);
    ctx.quadraticCurveTo(29, 35, 4, 32);
    ctx.quadraticCurveTo(29, 29, 32, 4);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

function evaluateMiniFollicleMask(x, y, z) {
  const lx = x + 0.145;
  const rx = x - 0.145;
  const ey = y - 0.068;
  const ez = z - 0.375;

  const dLeft = Math.hypot(lx, ey * 1.1, ez);
  const dRight = Math.hypot(rx, ey * 1.1, ez);
  const minEye = Math.min(dLeft, dRight);

  if (minEye < 0.068) return 0.0;
  const eyeMask = 0.25 + 0.75 * smoothstep(0.068, 0.12, minEye);

  const smileY = (y + 0.005) - (x * x) * 0.7;
  const distMouth = Math.hypot(x / 1.9, smileY * 1.5, z - 0.415);
  const mouthMask = 0.22 + 0.78 * smoothstep(0.032, 0.088, distMouth);

  const bottomMask = smoothstep(-0.46, -0.31, y);
  const earBoost = Math.max(0, y - 0.24) * 0.52;

  return Math.max(0.0, Math.min(1.24, eyeMask * mouthMask * bottomMask * (1.0 + earBoost)));
}

function evaluateMiniGroomFlow(x, y, z, nx, ny, nz) {
  let fx = x * 0.26;
  let fy = -0.78;
  let fz = (z - 0.06) * 0.24;

  const eyeCenters = [
    [-0.145, 0.068, 0.375],
    [0.145, 0.068, 0.375]
  ];
  for (let i = 0; i < 2; i++) {
    const [ex, ey, ez] = eyeCenters[i];
    const dx = x - ex;
    const dy = y - ey;
    const dz = z - ez;
    const d = Math.hypot(dx, dy, dz) + 1e-5;
    if (d < 0.22) {
      const inf = (1.0 - d / 0.22) * 0.85;
      fx += (dx / d) * inf;
      fy += (dy / d) * inf * 0.6;
      fz += (dz / d) * inf * 0.3;
    }
  }

  const dotFN = fx * nx + fy * ny + fz * nz;
  let tx = fx - dotFN * nx;
  let ty = fy - dotFN * ny;
  let tz = fz - dotFN * nz;
  const len = Math.hypot(tx, ty, tz);
  if (len > 1e-5) {
    tx /= len;
    ty /= len;
    tz /= len;
  } else {
    tx = 1.0;
    ty = 0.0;
    tz = 0.0;
  }
  return [tx, ty, tz];
}

function sculptMiniPosition(u, v, w) {
  // Slightly taller, nimble rabbit-fox silhouette so Puffik looks distinct from Ekotone
  let x = u * 0.41;
  let y = v * 0.44;
  let z = w * 0.40;

  const belly = 1.0 + 0.14 * Math.exp(-Math.pow((v + 0.24) / 0.52, 2.0));
  x *= belly;
  z *= 0.94 + 0.08 * Math.exp(-Math.pow((v + 0.2) / 0.55, 2.0));

  if (y < -0.24) {
    const t = (-0.24 - y) / 0.18;
    y = -0.24 - Math.tanh(t * 1.1) * 0.12;
  }

  // Distinct tall expressive ears
  const lEar = normalize3(-0.46, 0.88, 0.06);
  const rEar = normalize3(0.46, 0.88, 0.06);
  const dotL = Math.max(0.0, u * lEar[0] + v * lEar[1] + w * lEar[2]);
  const dotR = Math.max(0.0, u * rEar[0] + v * rEar[1] + w * rEar[2]);
  const ear = Math.pow(Math.max(dotL, dotR), 10.0) * 0.28;
  x += u * ear * 0.65;
  y += v * ear * 1.42;
  z += w * ear * 0.44;

  // Tiny nimble paws
  const lPaw = normalize3(-0.92, -0.20, 0.28);
  const rPaw = normalize3(0.92, -0.20, 0.28);
  const dotLPaw = Math.max(0.0, u * lPaw[0] + v * lPaw[1] + w * lPaw[2]);
  const dotRPaw = Math.max(0.0, u * rPaw[0] + v * rPaw[1] + w * rPaw[2]);
  const paw = Math.pow(Math.max(dotLPaw, dotRPaw), 15.0) * 0.115;
  x += u * paw;
  y += v * paw * 0.65;
  z += w * paw * 0.85;

  // Eye socket indentations
  const dEye = Math.min(
    Math.hypot(x + 0.145, y - 0.068, z - 0.375),
    Math.hypot(x - 0.145, y - 0.068, z - 0.375)
  );
  if (dEye < 0.14) {
    z -= (1.0 - smoothstep(0.0, 0.14, dEye)) * 0.026;
  }

  return [x, y, z];
}

function createMiniGeometry() {
  const geom = new THREE.SphereGeometry(1.0, 52, 38);
  const posAttr = geom.attributes.position;
  const count = posAttr.count;

  for (let i = 0; i < count; i++) {
    const [sx, sy, sz] = sculptMiniPosition(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    posAttr.setXYZ(i, sx, sy, sz);
  }
  geom.computeVertexNormals();

  const normAttr = geom.attributes.normal;
  const maskArr = new Float32Array(count);
  const tangentArr = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    maskArr[i] = evaluateMiniFollicleMask(x, y, z);
    const [tx, ty, tz] = evaluateMiniGroomFlow(x, y, z, nx, ny, nz);
    tangentArr[i * 3] = tx;
    tangentArr[i * 3 + 1] = ty;
    tangentArr[i * 3 + 2] = tz;
  }

  geom.setAttribute('aFollicleMask', new THREE.BufferAttribute(maskArr, 1));
  geom.setAttribute('aGroomTangent', new THREE.BufferAttribute(tangentArr, 3));
  return geom;
}

function createHairBladeTemplate(segments = 10) {
  const positions = [];
  const indices = [];
  for (let s = 0; s <= segments; s++) {
    const h = s / segments;
    positions.push(-1.0, h, 0.0);
    positions.push(1.0, h, 0.0);
  }
  for (let s = 0; s < segments; s++) {
    const row0 = s * 2;
    const row1 = row0 + 2;
    indices.push(row0, row0 + 1, row1);
    indices.push(row0 + 1, row1 + 1, row1);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  return geom;
}

/**
 * Tworzy „Puffika” — niezależnego małego włochatego przyjaciela Ekotone z własną fizyką poruszania,
 * twardą barierą separacji (zero nakładania sylwetek), sterowaniem ręką/kursorem 3D, własnym cieniem
 * kontaktowym oraz pełną synchronizacją mimiki rozmów i gestów społecznych.
 */
export function createMiniFluffCompanion(scene, initialParams = {}) {
  const root = new THREE.Group();
  root.name = 'MiniFluffCompanion';
  let visible = initialParams.visible !== false;
  root.visible = visible;
  scene.add(root);

  // Distinct cool arctic-cyan / mint / glacier palette contrasting Ekotone's warmer tones
  const bodyGeometry = createMiniGeometry();
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0e7490'),
    roughness: 0.72,
    metalness: 0.06
  });

  const bodyMesh = new THREE.Mesh(bodyGeometry, skinMaterial);
  bodyMesh.name = 'MiniFluffBody';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // Ringed bioluminescent pom-pom tail at the back
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, -0.12, -0.37);
  root.add(tailPivot);

  const tailGeo = new THREE.SphereGeometry(0.125, 16, 12);
  const tailTipGeo = new THREE.SphereGeometry(0.072, 12, 10);
  const tailRingGeo = new THREE.TorusGeometry(0.145, 0.012, 8, 24);
  const tailCoreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#cffafe'),
    roughness: 0.52,
    metalness: 0.06,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.28
  });
  const tailRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#7dd3fc'),
    transparent: true,
    opacity: 0.72
  });
  const tailMesh = new THREE.Mesh(tailGeo, tailCoreMat);
  tailMesh.position.set(0, 0.035, -0.045);
  tailPivot.add(tailMesh);
  const tailTipMesh = new THREE.Mesh(tailTipGeo, tailCoreMat);
  tailTipMesh.position.set(0, 0.11, -0.095);
  tailPivot.add(tailTipMesh);
  const tailRingMesh = new THREE.Mesh(tailRingGeo, tailRingMat);
  tailRingMesh.position.set(0, 0.035, -0.045);
  tailRingMesh.rotation.x = Math.PI * 0.38;
  tailPivot.add(tailRingMesh);

  // Articulated frosted ear-tip tufts & glowing chest heart crystal
  const earTuftGeo = new THREE.ConeGeometry(0.065, 0.17, 12);
  const earTuftMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0f2fe'),
    roughness: 0.56,
    emissive: new THREE.Color('#38bdf8'),
    emissiveIntensity: 0.18
  });
  const earTufts = [];
  for (const side of [-1, 1]) {
    const ePivot = new THREE.Group();
    ePivot.position.set(side * 0.21, 0.44, 0.02);
    ePivot.rotation.z = -side * 0.34;
    const eMesh = new THREE.Mesh(earTuftGeo, earTuftMat);
    eMesh.position.set(0, 0.06, 0);
    ePivot.add(eMesh);
    root.add(ePivot);
    earTufts.push({ pivot: ePivot, side });
  }

  // Chest Heart Crystal Gem synced with 4D Hologram & Local AI model pulse
  const chestGemGeo = new THREE.OctahedronGeometry(0.056, 0);
  const chestGemMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#38bdf8'),
    emissive: new THREE.Color('#0ea5e9'),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.18,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.94
  });
  const chestGemMesh = new THREE.Mesh(chestGemGeo, chestGemMat);
  chestGemMesh.position.set(0, -0.155, 0.385);
  chestGemMesh.scale.set(1.0, 1.25, 0.72);
  root.add(chestGemMesh);

  // Cute plush cheek tufts & front paw pads
  const cheekTuftGeo = new THREE.SphereGeometry(0.058, 12, 10);
  cheekTuftGeo.scale(1.25, 0.82, 0.68);
  const cheekTuftMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#bae6fd'),
    roughness: 0.72
  });
  const pawPadGeo = new THREE.SphereGeometry(0.042, 12, 10);
  pawPadGeo.scale(1.15, 0.82, 0.92);
  const pawPadMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0369a1'),
    roughness: 0.62,
    emissive: new THREE.Color('#0284c7'),
    emissiveIntensity: 0.16
  });
  for (const side of [-1, 1]) {
    const tuft = new THREE.Mesh(cheekTuftGeo, cheekTuftMat);
    tuft.position.set(side * 0.29, 0.015, 0.255);
    tuft.rotation.y = side * 0.45;
    root.add(tuft);

    const paw = new THREE.Mesh(pawPadGeo, pawPadMat);
    paw.position.set(side * 0.265, -0.25, 0.295);
    root.add(paw);
  }

  // Facial features container with multi-layered sapphire blue eyes & articulated eyelids/brows
  const faceGroup = new THREE.Group();
  faceGroup.name = 'MiniFluffFace';
  root.add(faceGroup);

  const irisTextures = {
    calm: createSapphireIrisTextureVariant('calm'),
    radiant: createSapphireIrisTextureVariant('radiant'),
    listening: createSapphireIrisTextureVariant('listening'),
    thinking: createSapphireIrisTextureVariant('thinking')
  };
  const starTexture = createStarSparkleTexture();

  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#04101d'),
    roughness: 0.03,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0
  });
  const irisMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#7dd3fc'),
    map: irisTextures.calm || null
  });
  const irisGlowMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const pupilMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color('#020617') });
  const catchMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffffff') });
  const starCatchMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff'),
    map: starTexture || null,
    transparent: true,
    opacity: 0.2,
    depthWrite: false
  });
  const eyelidMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#0e7490'),
    roughness: 0.65,
    side: THREE.DoubleSide
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#bae6fd'),
    roughness: 0.62
  });
  const blushMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#38bdf8'),
    transparent: true,
    opacity: 0.56,
    depthWrite: false
  });
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0ea5e9'),
    emissive: new THREE.Color('#0369a1'),
    emissiveIntensity: 0.25,
    roughness: 0.18,
    clearcoat: 0.9
  });

  const eyeballGeo = new THREE.SphereGeometry(0.082, 24, 18);
  eyeballGeo.scale(0.98, 1.14, 0.72);
  const irisGeo = new THREE.CircleGeometry(0.058, 24);
  const irisGlowGeo = new THREE.RingGeometry(0.052, 0.068, 28);
  const pupilGeo = new THREE.CircleGeometry(0.026, 20);
  const catchGeo = new THREE.SphereGeometry(0.021, 10, 8);
  catchGeo.scale(1.0, 1.15, 0.35);
  const catchSubGeo = new THREE.SphereGeometry(0.011, 8, 6);
  const starCatchGeo = new THREE.PlaneGeometry(0.044, 0.044);
  const eyelidGeo = new THREE.SphereGeometry(0.085, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52);
  eyelidGeo.scale(0.99, 1.15, 0.75);
  const browGeo = new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.014, 0.048, 6, 10) : new THREE.SphereGeometry(0.028, 10, 8);
  if (!THREE.CapsuleGeometry) browGeo.scale(1.8, 0.55, 0.7);
  const blushGeo = new THREE.SphereGeometry(0.056, 12, 10);
  blushGeo.scale(1.4, 0.74, 0.34);

  const eyes = [];
  const blushes = [];
  for (const side of [-1, 1]) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.145, 0.074, 0.372);
    eyePivot.rotation.y = side * 0.20;

    eyePivot.add(new THREE.Mesh(eyeballGeo, eyeMaterial));

    const iris = new THREE.Mesh(irisGeo, irisMaterial);
    iris.position.set(0, -0.004, 0.060);
    eyePivot.add(iris);

    const irisGlow = new THREE.Mesh(irisGlowGeo, irisGlowMaterial);
    irisGlow.position.set(0, -0.004, 0.0608);
    eyePivot.add(irisGlow);

    const pupil = new THREE.Mesh(pupilGeo, pupilMaterial);
    pupil.position.set(0, -0.004, 0.062);
    eyePivot.add(pupil);

    const catchMain = new THREE.Mesh(catchGeo, catchMat);
    catchMain.position.set(-side * 0.019, 0.024, 0.065);
    eyePivot.add(catchMain);

    const catchSub = new THREE.Mesh(catchSubGeo, catchMat);
    catchSub.position.set(side * 0.022, -0.022, 0.064);
    eyePivot.add(catchSub);

    const starCatch = new THREE.Mesh(starCatchGeo, starCatchMat);
    starCatch.position.set(-side * 0.018, 0.022, 0.0665);
    eyePivot.add(starCatch);

    const eyelid = new THREE.Mesh(eyelidGeo, eyelidMaterial);
    eyelid.rotation.x = -Math.PI * 0.48;
    eyePivot.add(eyelid);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(0, 0.105, 0.032);
    brow.rotation.z = Math.PI * 0.5 - side * 0.14;
    eyePivot.add(brow);

    faceGroup.add(eyePivot);
    eyes.push({ pivot: eyePivot, iris, irisGlow, pupil, catchMain, catchSub, starCatch, eyelid, brow, side });

    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * 0.215, -0.008, 0.375);
    blush.rotation.y = side * 0.38;
    faceGroup.add(blush);
    blushes.push(blush);
  }

  const noseGeo = new THREE.SphereGeometry(0.025, 12, 10);
  const noseMesh = new THREE.Mesh(noseGeo, noseMat);
  noseMesh.scale.set(1.28, 0.86, 0.84);
  noseMesh.position.set(0, 0.026, 0.417);
  faceGroup.add(noseMesh);

  const smileGeo = new THREE.TorusGeometry(0.044, 0.0075, 8, 16, Math.PI * 0.74);
  const smileMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#083344') });
  const smileMesh = new THREE.Mesh(smileGeo, smileMat);
  smileMesh.position.set(0, 0.002, 0.402);
  smileMesh.rotation.z = Math.PI * 1.13;
  faceGroup.add(smileMesh);

  const speakMouthGeo = new THREE.SphereGeometry(0.03, 12, 10);
  speakMouthGeo.scale(1.18, 0.88, 0.46);
  const speakMouthMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#0f172a'),
    transparent: true,
    opacity: 0.0
  });
  const speakMouthMesh = new THREE.Mesh(speakMouthGeo, speakMouthMat);
  speakMouthMesh.position.set(0, -0.01, 0.406);
  faceGroup.add(speakMouthMesh);

  // Ground contact shadow disc in world space directly under Puffik
  const shadowTexture = createContactShadowTexture();
  const shadowGeo = new THREE.CircleGeometry(0.56, 28);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture || null,
    color: new THREE.Color('#030712'),
    transparent: true,
    opacity: shadowTexture ? 0.85 : 0.26,
    depthWrite: false
  });
  const groundShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  groundShadowMesh.name = 'MiniFluffGroundShadow';
  groundShadowMesh.visible = visible;
  scene.add(groundShadowMesh);

  // Subtle 3D reticle ring around Puffik when targeted / dragged / guided by user hand
  const targetRingGeo = new THREE.RingGeometry(0.52, 0.57, 36);
  targetRingGeo.rotateX(-Math.PI / 2);
  const targetRingMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#22d3ee'),
    transparent: true,
    opacity: 0.0,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const targetRingMesh = new THREE.Mesh(targetRingGeo, targetRingMat);
  targetRingMesh.name = 'MiniFluffTargetRing';
  targetRingMesh.visible = visible;
  scene.add(targetRingMesh);

  // Lightweight proximity greeting sparks connecting Ekotone and Puffik when near
  const sparkPositions = new Float32Array(SPARK_COUNT * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: new THREE.Color('#67e8f9'),
    size: 0.055,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.name = 'MiniFluffProximitySparks';
  sparkPoints.frustumCulled = false;
  sparkPoints.visible = visible;
  scene.add(sparkPoints);

  // Volumetric fur uniforms synced with 3D scene lighting
  const sharedUniforms = {
    uPhysicsTex: { value: null },
    uFurLength: { value: 0.145 },
    uFurDensity: { value: 0.92 },
    uClumping: { value: 0.44 },
    uCurliness: { value: 0.42 },
    uBaseColor: { value: new THREE.Color('#38bdf8') },
    uTipColor: { value: new THREE.Color('#a7f3d0') },
    uRoughness: { value: 0.30 },
    uSpecular: { value: 0.72 },
    uKeyLightDir: { value: new THREE.Vector3(0.6, 0.8, 0.7).normalize() },
    uKeyLightColor: { value: new THREE.Color(initialParams.keyColor || '#fff7ed') },
    uKeyLightIntensity: { value: initialParams.lightIntensity ?? 1.35 },
    uRimLightDir: { value: new THREE.Vector3(-0.6, 0.4, -0.85).normalize() },
    uRimLightColor: { value: new THREE.Color('#a5f3fc') },
    uRimIntensity: { value: initialParams.rimIntensity ?? 1.35 },
    uAmbientIntensity: { value: 0.68 },
    uEnvSkyColor: { value: new THREE.Color('#e0f2fe') },
    uEnvGroundColor: { value: new THREE.Color('#0f172a') },
    uEnvTintStrength: { value: 0.25 },
    uTime: { value: 0.0 },
    uWindStrength: { value: initialParams.windStrength ?? 0.65 },
    uPointerLocalPos: { value: new THREE.Vector3(0, 0, 1) },
    uPointerActive: { value: 0.0 },
    uGpuFurMode: { value: 0.0 },
    uShellCountScale: { value: 1.0 },
    uWebGLInertia: { value: new THREE.Vector3(0, 0, 0) },
    uBoopShockwave: { value: 0.0 },
    uPlasmaMode: { value: 0.0 },
    uCosmicWave: { value: 0.0 },
    uSleepDim: { value: 0.0 },
    uHairstyle: { value: 2.0 },
    uQuantumActive: { value: 0.0 },
    uQuantumSuperposition: { value: 0.0 },
    uQuantumEntanglement: { value: 0.0 },
    uQuantumPhase: { value: 0.0 },
    uQuantumEigenBias: { value: 1.0 },
    uQuantumCoherence: { value: 1.0 },
    uQuantumRabiFreq: { value: 0.75 },
    uQuantumCollapseFlash: { value: 0.0 }
  };

  // Shell mesh
  const shellGeometry = new THREE.InstancedBufferGeometry();
  shellGeometry.index = bodyGeometry.index;
  shellGeometry.attributes.position = bodyGeometry.attributes.position;
  shellGeometry.attributes.normal = bodyGeometry.attributes.normal;
  shellGeometry.attributes.uv = bodyGeometry.attributes.uv;
  shellGeometry.attributes.aFollicleMask = bodyGeometry.attributes.aFollicleMask;
  shellGeometry.attributes.aGroomTangent = bodyGeometry.attributes.aGroomTangent;

  const shellIndices = new Float32Array(MINI_SHELL_COUNT);
  for (let i = 0; i < MINI_SHELL_COUNT; i++) {
    shellIndices[i] = (i + 1) / MINI_SHELL_COUNT;
  }
  shellGeometry.setAttribute('aShellIndex', new THREE.InstancedBufferAttribute(shellIndices, 1));
  shellGeometry.instanceCount = MINI_SHELL_COUNT;

  const shellMaterial = new THREE.ShaderMaterial({
    vertexShader: SHELL_VERTEX_SHADER,
    fragmentShader: SHELL_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.FrontSide
  });

  const shellMesh = new THREE.Mesh(shellGeometry, shellMaterial);
  shellMesh.name = 'MiniFluffShells';
  shellMesh.frustumCulled = false;
  shellMesh.renderOrder = 1;
  root.add(shellMesh);

  // Instanced plush strands
  const templateGeo = createHairBladeTemplate(10);
  const strandGeometry = new THREE.InstancedBufferGeometry();
  strandGeometry.index = templateGeo.index;
  strandGeometry.attributes.position = templateGeo.attributes.position;

  const posAttr = bodyGeometry.attributes.position;
  const normAttr = bodyGeometry.attributes.normal;
  const maskAttr = bodyGeometry.attributes.aFollicleMask;
  const tanAttr = bodyGeometry.attributes.aGroomTangent;
  const idxAttr = bodyGeometry.index;
  const triCount = idxAttr.count / 3;

  const cumArea = new Float32Array(triCount);
  let totalArea = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = idxAttr.getX(t * 3);
    const i1 = idxAttr.getX(t * 3 + 1);
    const i2 = idxAttr.getX(t * 3 + 2);
    _tmpVecA.fromBufferAttribute(posAttr, i0);
    _tmpVecB.fromBufferAttribute(posAttr, i1);
    _tmpVecC.fromBufferAttribute(posAttr, i2);
    _tmpVecB.sub(_tmpVecA);
    _tmpVecC.sub(_tmpVecA);
    const area = _tmpDir.crossVectors(_tmpVecB, _tmpVecC).length() * 0.5;
    totalArea += area;
    cumArea[t] = totalArea;
  }

  const rootPosArr = new Float32Array(MINI_STRAND_COUNT * 3);
  const rootNormArr = new Float32Array(MINI_STRAND_COUNT * 3);
  const groomDirArr = new Float32Array(MINI_STRAND_COUNT * 3);
  const clumpOffsetArr = new Float32Array(MINI_STRAND_COUNT * 3);
  const seedArr = new Float32Array(MINI_STRAND_COUNT);
  const maskValArr = new Float32Array(MINI_STRAND_COUNT);

  let validCount = 0;
  let attempts = 0;
  while (validCount < MINI_STRAND_COUNT && attempts < MINI_STRAND_COUNT * 4) {
    attempts++;
    const rArea = Math.random() * totalArea;
    let lo = 0;
    let hi = triCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cumArea[mid] < rArea) lo = mid + 1;
      else hi = mid;
    }
    const i0 = idxAttr.getX(lo * 3);
    const i1 = idxAttr.getX(lo * 3 + 1);
    const i2 = idxAttr.getX(lo * 3 + 2);
    let r1 = Math.random();
    let r2 = Math.random();
    if (r1 + r2 > 1.0) {
      r1 = 1.0 - r1;
      r2 = 1.0 - r2;
    }
    const r0 = 1.0 - r1 - r2;

    const px = posAttr.getX(i0) * r0 + posAttr.getX(i1) * r1 + posAttr.getX(i2) * r2;
    const py = posAttr.getY(i0) * r0 + posAttr.getY(i1) * r1 + posAttr.getY(i2) * r2;
    const pz = posAttr.getZ(i0) * r0 + posAttr.getZ(i1) * r1 + posAttr.getZ(i2) * r2;
    const mask = maskAttr.getX(i0) * r0 + maskAttr.getX(i1) * r1 + maskAttr.getX(i2) * r2;
    if (mask < 0.08) continue;

    let nx = normAttr.getX(i0) * r0 + normAttr.getX(i1) * r1 + normAttr.getX(i2) * r2;
    let ny = normAttr.getY(i0) * r0 + normAttr.getY(i1) * r1 + normAttr.getY(i2) * r2;
    let nz = normAttr.getZ(i0) * r0 + normAttr.getZ(i1) * r1 + normAttr.getZ(i2) * r2;
    const nLen = Math.hypot(nx, ny, nz) || 1.0;
    nx /= nLen; ny /= nLen; nz /= nLen;

    let gx = tanAttr.getX(i0) * r0 + tanAttr.getX(i1) * r1 + tanAttr.getX(i2) * r2;
    let gy = tanAttr.getY(i0) * r0 + tanAttr.getY(i1) * r1 + tanAttr.getY(i2) * r2;
    let gz = tanAttr.getZ(i0) * r0 + tanAttr.getZ(i1) * r1 + tanAttr.getZ(i2) * r2;
    const gLen = Math.hypot(gx, gy, gz) || 1.0;
    gx /= gLen; gy /= gLen; gz /= gLen;

    const idx3 = validCount * 3;
    rootPosArr[idx3] = px;
    rootPosArr[idx3 + 1] = py;
    rootPosArr[idx3 + 2] = pz;
    rootNormArr[idx3] = nx;
    rootNormArr[idx3 + 1] = ny;
    rootNormArr[idx3 + 2] = nz;
    groomDirArr[idx3] = gx;
    groomDirArr[idx3 + 1] = gy;
    groomDirArr[idx3 + 2] = gz;
    clumpOffsetArr[idx3] = (Math.random() - 0.5) * 0.04;
    clumpOffsetArr[idx3 + 1] = (Math.random() - 0.5) * 0.04;
    clumpOffsetArr[idx3 + 2] = (Math.random() - 0.5) * 0.04;
    seedArr[validCount] = validCount / MINI_STRAND_COUNT;
    maskValArr[validCount] = mask;
    validCount++;
  }

  strandGeometry.setAttribute('aRootPos', new THREE.InstancedBufferAttribute(rootPosArr, 3));
  strandGeometry.setAttribute('aRootNormal', new THREE.InstancedBufferAttribute(rootNormArr, 3));
  strandGeometry.setAttribute('aGroomDir', new THREE.InstancedBufferAttribute(groomDirArr, 3));
  strandGeometry.setAttribute('aClumpOffset', new THREE.InstancedBufferAttribute(clumpOffsetArr, 3));
  strandGeometry.setAttribute('aStrandSeed', new THREE.InstancedBufferAttribute(seedArr, 1));
  strandGeometry.setAttribute('aMaskValue', new THREE.InstancedBufferAttribute(maskValArr, 1));
  strandGeometry.instanceCount = validCount;

  const strandMaterial = new THREE.ShaderMaterial({
    vertexShader: STRAND_VERTEX_SHADER,
    fragmentShader: STRAND_FRAGMENT_SHADER,
    uniforms: sharedUniforms,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide
  });

  const strandMesh = new THREE.Mesh(strandGeometry, strandMaterial);
  strandMesh.name = 'MiniFluffStrands';
  strandMesh.frustumCulled = false;
  strandMesh.renderOrder = 2;
  root.add(strandMesh);

  // Independent kinematics, collision separation, hand guidance & social mood state
  const state = {
    formationMode: 'free', // 'free' | 'close' | 'hand_guide'
    orbitAngle: 0.42,
    hopPhase: 0.0,
    hopImpulse: 0.0,
    boopWave: 0.0,
    petEnergy: 0.0,
    sleepBlend: 0.0,
    independentSleep: false,
    independentNapTimer: 0.0,
    blinkTimer: 0.0,
    nextBlink: 2.1,
    happySpin: 0.0,
    speechViseme: 0.0,
    isSpeaking: false,
    pointerOver: false,
    performanceMode: false,
    isGrabbed: false,
    handGuideActive: false,
    handGuideTimer: 0.0,
    manualHoldTimer: 0.0,
    waypointTimer: 2.4,
    waypointAngle: 0.52,
    waypointDistMult: 2.95,
    lastSeparationDist: 2.65,
    lastCreatureScale: 1.0,
    sparkAlpha: 0.0,
    aiPulse: 0.0,
    aiThinking: false,
    earWiggleEnergy: 0.0,
    curiousTilt: 0.0,
    hasGazeTarget: false,
    gazeTargetWorld: new THREE.Vector3(0, 0, 0),
    handTargetWorld: new THREE.Vector3(2.55, -0.52, 0.55),
    grabWorldPos: new THREE.Vector3(2.55, -0.52, 0.55),
    inertia: new THREE.Vector3(),
    pos: new THREE.Vector3(2.55, -0.52, 0.55),
    targetPos: new THREE.Vector3(2.55, -0.52, 0.55),
    velocity: new THREE.Vector3(),
    pointerLocal: new THREE.Vector3(0, 0, 1),
    // Dynamic sapphire eyes mood state & smooth transition blends
    eyeMoodOverride: 'auto',
    activeEyeMood: 'calm',
    lastIrisVariant: 'calm',
    moodSurpriseTimer: 0.0,
    moodExcitedTimer: 0.0,
    eyeCurColor: new THREE.Color('#7dd3fc'),
    eyeCurGlowColor: new THREE.Color('#0ea5e9'),
    eyeCurBlushColor: new THREE.Color('#38bdf8'),
    eyeCurGlowOpacity: 0.24,
    eyeCurPupilScale: 0.86,
    eyeCurStarOpacity: 0.14,
    eyeCurLidBias: 0.0,
    eyeCurBrowRaise: 0.0,
    eyeCurBrowTilt: 0.14,
    eyeCurBlushBoost: 0.0,
    // Voice / Microphone (VAD) + Touch second-order spring kinematics for ears & tail
    micVolume: 0.0,
    isUserSpeaking: false,
    micEnvelope: 0.0,
    aiVoiceLevel: 0.0,
    touchSideImpulse: 0.0,
    touchTailBoost: 0.0,
    earSpringL: { pos: 0.34, vel: 0.0 },
    earSpringR: { pos: -0.34, vel: 0.0 },
    earForwardSpring: { pos: 0.0, vel: 0.0 },
    tailYawSpring: { pos: 0.0, vel: 0.0 },
    tailPitchSpring: { pos: 0.0, vel: 0.0 },
    tailRingSpinRate: 1.6,
    earSpringEnergy: 0.0,
    tailWagRate: 0.0
  };
  root.position.copy(state.pos);

  function clampTargetOutsideSeparation(vec, creaturePos, creatureScale) {
    const minSep = 2.45 * creatureScale;
    const maxRadius = 4.65 * creatureScale;
    let dx = vec.x - creaturePos.x;
    let dz = vec.z - creaturePos.z;
    let dist = Math.hypot(dx, dz);
    if (dist < 1e-4) {
      dx = 1.0;
      dz = 0.25;
      dist = Math.hypot(dx, dz);
    }
    const nx = dx / dist;
    const nz = dz / dist;
    if (dist < minSep) {
      vec.x = creaturePos.x + nx * minSep;
      vec.z = creaturePos.z + nz * minSep;
    } else if (dist > maxRadius) {
      vec.x = creaturePos.x + nx * maxRadius;
      vec.z = creaturePos.z + nz * maxRadius;
    }
    return vec;
  }

  function wakeIfSleeping() {
    if (state.independentSleep) {
      state.independentSleep = false;
      state.independentNapTimer = 0.0;
    }
  }

  function triggerBoop() {
    wakeIfSleeping();
    state.hopImpulse = 1.2;
    state.boopWave = 1.0;
    state.petEnergy = Math.min(1.0, state.petEnergy + 0.72);
    state.moodSurpriseTimer = 1.35;
    state.touchTailBoost = Math.min(1.0, state.touchTailBoost + 0.9);
    state.earSpringL.vel -= 4.2;
    state.earSpringR.vel += 4.2;
    state.happySpin += Math.PI * 2.0;
  }

  function triggerMiniPirouette() {
    wakeIfSleeping();
    state.hopImpulse = 1.38;
    state.boopWave = 0.92;
    state.petEnergy = 1.0;
    state.earWiggleEnergy = 1.0;
    state.moodExcitedTimer = 2.6;
    state.touchTailBoost = 1.0;
    state.tailYawSpring.vel += 14.0;
    state.happySpin += Math.PI * 4.0;
  }

  function triggerSpeechEvolutionCelebration() {
    wakeIfSleeping();
    state.hopImpulse = 1.48;
    state.boopWave = 1.0;
    state.petEnergy = 1.0;
    state.earWiggleEnergy = 1.0;
    state.moodExcitedTimer = 3.2;
    state.touchTailBoost = 1.0;
    state.earForwardSpring.vel += 7.5;
    state.happySpin += Math.PI * 4.0;
  }

  function triggerMutualGreeting() {
    wakeIfSleeping();
    state.hopImpulse = Math.max(state.hopImpulse, 0.92);
    state.petEnergy = Math.min(1.0, state.petEnergy + 0.65);
    state.earWiggleEnergy = 1.0;
    state.moodExcitedTimer = Math.max(state.moodExcitedTimer, 1.8);
    state.curiousTilt = 0.24;
  }

  function triggerPlayfulNudge() {
    wakeIfSleeping();
    state.hopImpulse = Math.max(state.hopImpulse, 0.68);
    state.earWiggleEnergy = 0.85;
    state.curiousTilt = -0.28;
  }

  function triggerSpeechMemoryReaction(kind = 'learn') {
    wakeIfSleeping();
    if (kind === 'accurate') {
      state.hopImpulse = Math.max(state.hopImpulse, 1.05);
      state.petEnergy = Math.min(1.0, state.petEnergy + 0.72);
      state.earWiggleEnergy = 1.0;
      state.moodExcitedTimer = Math.max(state.moodExcitedTimer, 2.0);
      state.touchTailBoost = Math.min(1.0, state.touchTailBoost + 0.9);
      state.tailYawSpring.vel += 11.0;
    } else if (kind === 'mismatch') {
      state.earWiggleEnergy = 1.0;
      state.earForwardSpring.vel += 6.5;
      state.curiousTilt = 0.34;
      state.aiPulse = Math.max(state.aiPulse, 0.65);
      state.tailPitchSpring.vel += 3.2;
    } else {
      state.earWiggleEnergy = Math.max(state.earWiggleEnergy, 0.75);
      state.touchTailBoost = Math.min(1.0, state.touchTailBoost + 0.45);
      state.hopImpulse = Math.max(state.hopImpulse, 0.42);
    }
  }

  function setAiActivityPulse(pulse = 0, thinking = false) {
    state.aiPulse = Math.max(0, Math.min(1, Number(pulse) || 0));
    state.aiThinking = Boolean(thinking);
    if (state.aiThinking || state.aiPulse > 0.25) {
      state.earWiggleEnergy = Math.max(state.earWiggleEnergy, 0.45);
    }
  }

  function setVoiceActivityInput({ micVolume = 0, isUserSpeaking = false, aiOutputLevel = 0 } = {}) {
    state.micVolume = Math.max(0, Math.min(1.5, Number(micVolume) || 0));
    state.isUserSpeaking = Boolean(isUserSpeaking) || state.micVolume > 0.04;
    state.aiVoiceLevel = Math.max(0, Math.min(1, Number(aiOutputLevel) || 0));
    if (state.isUserSpeaking) {
      wakeIfSleeping();
      state.earWiggleEnergy = Math.max(state.earWiggleEnergy, Math.min(1.0, 0.35 + state.micVolume * 2.2));
    }
  }

  function setEyeMood(mood = 'auto') {
    if (PUFFIK_EYE_MOODS.includes(mood)) {
      state.eyeMoodOverride = mood;
    }
    return state.eyeMoodOverride;
  }

  function cycleEyeMood() {
    const idx = PUFFIK_EYE_MOODS.indexOf(state.eyeMoodOverride);
    const next = PUFFIK_EYE_MOODS[(idx + 1) % PUFFIK_EYE_MOODS.length];
    return setEyeMood(next);
  }

  function getEyeMoodInfo() {
    const preset = EYE_MOOD_PRESETS[state.activeEyeMood] || EYE_MOOD_PRESETS.calm;
    return {
      override: state.eyeMoodOverride,
      active: state.activeEyeMood,
      label: preset.label
    };
  }

  function triggerSummonHop() {
    visible = true;
    root.visible = true;
    groundShadowMesh.visible = true;
    targetRingMesh.visible = true;
    sparkPoints.visible = true;
    wakeIfSleeping();
    state.hopImpulse = 1.25;
    state.boopWave = 0.95;
    state.petEnergy = 1.0;
    state.earWiggleEnergy = 1.0;
    state.moodExcitedTimer = 2.1;
    state.happySpin += Math.PI * 2.0;
  }

  function triggerPetting(intensity = 0.5) {
    wakeIfSleeping();
    const boost = Math.min(0.45, intensity * 0.28);
    state.petEnergy = Math.min(1.0, state.petEnergy + boost);
    state.touchTailBoost = Math.min(1.0, state.touchTailBoost + boost * 1.45);
    state.earWiggleEnergy = Math.min(1.0, state.earWiggleEnergy + boost * 0.9);
  }

  function setPointerInteraction(over, worldPoint = null) {
    state.pointerOver = Boolean(over);
    if (over && worldPoint) {
      state.pointerLocal.copy(worldPoint);
      root.worldToLocal(state.pointerLocal);
      sharedUniforms.uPointerLocalPos.value.copy(state.pointerLocal);
      sharedUniforms.uPointerActive.value = 1.0;
      state.touchSideImpulse = THREE.MathUtils.clamp(state.pointerLocal.x * 2.2, -1.0, 1.0);
    } else {
      sharedUniforms.uPointerActive.value = 0.0;
    }
  }

  function setGrabbed(grabbed, worldPoint = null) {
    state.isGrabbed = Boolean(grabbed);
    if (state.isGrabbed) {
      wakeIfSleeping();
      state.manualHoldTimer = 4.2;
      if (worldPoint) {
        state.grabWorldPos.copy(worldPoint);
      } else {
        state.grabWorldPos.copy(state.pos);
      }
      state.hopImpulse = Math.max(state.hopImpulse, 0.35);
    }
  }

  function updateGrabPosition(worldPoint) {
    if (!worldPoint) return;
    state.grabWorldPos.copy(worldPoint);
    state.manualHoldTimer = 4.2;
  }

  function setHandGuideTarget(worldPoint, active = true) {
    if (worldPoint) {
      state.handTargetWorld.copy(worldPoint);
    }
    state.handGuideActive = Boolean(active);
    if (state.handGuideActive) {
      wakeIfSleeping();
      state.handGuideTimer = 1.65;
      state.gazeTargetWorld.copy(state.handTargetWorld);
      state.hasGazeTarget = true;
    }
  }

  function setFormationMode(mode) {
    if (FORMATION_MODES.includes(mode)) {
      state.formationMode = mode;
      state.manualHoldTimer = 0;
      if (mode === 'hand_guide') {
        state.handGuideTimer = Math.max(state.handGuideTimer, 2.5);
      }
    }
    return state.formationMode;
  }

  function cycleFormationMode() {
    const idx = FORMATION_MODES.indexOf(state.formationMode);
    const next = FORMATION_MODES[(idx + 1) % FORMATION_MODES.length];
    return setFormationMode(next);
  }

  function setGazeTarget(worldVec = null) {
    if (worldVec) {
      state.gazeTargetWorld.copy(worldVec);
      state.hasGazeTarget = true;
    } else {
      state.hasGazeTarget = false;
    }
  }

  function setSpeechViseme(openness = 0, speaking = false) {
    state.speechViseme = Math.max(0, Math.min(1, Number(openness) || 0));
    state.isSpeaking = Boolean(speaking) || state.speechViseme > 0.05;
  }

  function setIndependentSleep(sleeping) {
    state.independentSleep = Boolean(sleeping);
    state.independentNapTimer = 0;
    return state.independentSleep;
  }

  function setVisible(next) {
    visible = Boolean(next);
    root.visible = visible;
    groundShadowMesh.visible = visible;
    targetRingMesh.visible = visible;
    sparkPoints.visible = visible;
    if (visible) {
      wakeIfSleeping();
      state.hopImpulse = 0.75;
    }
    return visible;
  }

  function setPerformanceMode(enabled) {
    state.performanceMode = Boolean(enabled);
    if (state.performanceMode) {
      shellGeometry.instanceCount = MINI_PERF_SHELL_COUNT;
      sharedUniforms.uShellCountScale.value = MINI_SHELL_COUNT / MINI_PERF_SHELL_COUNT;
      strandGeometry.instanceCount = Math.min(validCount, MINI_PERF_STRAND_COUNT);
    } else {
      shellGeometry.instanceCount = MINI_SHELL_COUNT;
      sharedUniforms.uShellCountScale.value = 1.0;
      strandGeometry.instanceCount = validCount;
    }
  }

  function syncLighting(light = {}) {
    if (light.keyLightDir) sharedUniforms.uKeyLightDir.value.copy(light.keyLightDir);
    if (light.keyLightColor) sharedUniforms.uKeyLightColor.value.copy(light.keyLightColor);
    if (light.keyLightIntensity !== undefined) sharedUniforms.uKeyLightIntensity.value = light.keyLightIntensity;
    if (light.rimLightDir) sharedUniforms.uRimLightDir.value.copy(light.rimLightDir);
    if (light.rimLightColor) sharedUniforms.uRimLightColor.value.copy(light.rimLightColor);
    if (light.rimIntensity !== undefined) sharedUniforms.uRimIntensity.value = light.rimIntensity;
    if (light.envSkyColor) sharedUniforms.uEnvSkyColor.value.copy(light.envSkyColor);
    if (light.envGroundColor) sharedUniforms.uEnvGroundColor.value.copy(light.envGroundColor);
    if (light.envTintStrength !== undefined) sharedUniforms.uEnvTintStrength.value = light.envTintStrength;
    if (light.windStrength !== undefined) sharedUniforms.uWindStrength.value = light.windStrength;
  }

  function update(dt, elapsedTime, opts = {}) {
    if (!visible) return;
    const safeDt = Math.min(Math.max(dt || 0.016, 0.001), 0.045);

    const creaturePos = opts.creaturePos || _tmpVecA.set(0, 0, 0);
    const creatureScale = Math.max(0.15, Number(opts.creatureScale) || 1.0);
    state.lastCreatureScale = creatureScale;

    // Asynchronous nap cycle: Puffik follows deep room sleep gently or naps independently at intervals
    const ekotoneSleeping = Boolean(opts.isSleeping);
    if (ekotoneSleeping) {
      state.independentNapTimer += safeDt;
      if (state.independentNapTimer > 2.6) {
        state.independentSleep = true;
      }
    } else if (state.independentNapTimer > 0 && !state.independentSleep) {
      state.independentNapTimer = Math.max(0, state.independentNapTimer - safeDt);
    }
    const isSleeping = state.independentSleep;

    const isEkotonePetted = Boolean(opts.isEkotonePetted);
    const ekotoneBoop = Number(opts.boopShockwave) || 0;

    state.sleepBlend = THREE.MathUtils.damp(state.sleepBlend, isSleeping ? 1.0 : 0.0, 3.0, safeDt);
    state.petEnergy *= Math.exp(-safeDt * 2.0);
    state.boopWave *= Math.exp(-safeDt * 4.5);
    state.hopImpulse *= Math.exp(-safeDt * 3.6);
    state.happySpin *= Math.exp(-safeDt * 4.0);
    state.handGuideTimer = Math.max(0, state.handGuideTimer - safeDt);
    if (!state.isGrabbed) {
      state.manualHoldTimer = Math.max(0, state.manualHoldTimer - safeDt);
    }

    if (isEkotonePetted) {
      state.petEnergy = Math.min(1.0, state.petEnergy + safeDt * 0.65);
    }
    if (ekotoneBoop > 0.45 && state.hopImpulse < 0.25 && !isSleeping) {
      state.hopImpulse = Math.max(state.hopImpulse, ekotoneBoop * 0.62);
    }

    root.scale.setScalar(creatureScale);
    const groundY = creaturePos.y - (isSleeping ? 0.56 : 0.50) * creatureScale;

    // Compute desired XZ target based on grab, active hand-guide, close, or free-roam mode
    let targetX = state.pos.x;
    let targetZ = state.pos.z;
    let targetHoverY = 0;

    if (state.isGrabbed) {
      _tmpVecB.copy(state.grabWorldPos);
      clampTargetOutsideSeparation(_tmpVecB, creaturePos, creatureScale);
      targetX = _tmpVecB.x;
      targetZ = _tmpVecB.z;
      targetHoverY = Math.max(0.18 * creatureScale, (_tmpVecB.y - groundY));
    } else if (
      (state.formationMode === 'hand_guide' || state.handGuideTimer > 0.01) &&
      !isSleeping
    ) {
      _tmpVecB.copy(state.handTargetWorld);
      clampTargetOutsideSeparation(_tmpVecB, creaturePos, creatureScale);
      targetX = _tmpVecB.x;
      targetZ = _tmpVecB.z;
    } else if (state.manualHoldTimer > 0.01) {
      // Remain where user dropped him for a moment before casually roaming again
      _tmpVecB.set(state.pos.x, groundY, state.pos.z);
      clampTargetOutsideSeparation(_tmpVecB, creaturePos, creatureScale);
      targetX = _tmpVecB.x;
      targetZ = _tmpVecB.z;
    } else if (state.formationMode === 'close') {
      const orbitSpeed = isSleeping ? 0.08 : (0.28 + state.petEnergy * 0.35);
      state.orbitAngle = (state.orbitAngle + safeDt * orbitSpeed) % (Math.PI * 200);
      const dist = (isSleeping ? 2.52 : 2.68) * creatureScale;
      const sideAngle = 0.42 + Math.sin(state.orbitAngle * 0.45) * 0.55;
      targetX = creaturePos.x + Math.cos(sideAngle) * dist;
      targetZ = creaturePos.z + Math.sin(sideAngle) * dist * 0.72 + 0.28 * creatureScale;
    } else {
      // 'free' independent wander waypoints across arena
      state.waypointTimer -= safeDt;
      if (state.waypointTimer <= 0 && !isSleeping) {
        state.waypointTimer = 3.2 + Math.random() * 3.8;
        const swing = (Math.random() - 0.5) * 2.1;
        state.waypointAngle = Math.max(-1.35, Math.min(1.45, state.waypointAngle + swing));
        // Occasionally wander slightly left vs right in front of camera
        if (Math.random() < 0.32) {
          state.waypointAngle = (Math.random() > 0.5 ? 0.45 : Math.PI - 0.45) + (Math.random() - 0.5) * 0.4;
        }
        state.waypointDistMult = 2.62 + Math.random() * 1.15;
      }
      const dist = (isSleeping ? 2.58 : state.waypointDistMult) * creatureScale;
      targetX = creaturePos.x + Math.cos(state.waypointAngle) * dist;
      targetZ = creaturePos.z + Math.sin(state.waypointAngle) * dist * 0.62 + 0.25 * creatureScale;
    }

    const hopFreq = 3.4 + state.petEnergy * 3.8 + (state.handGuideTimer > 0 ? 2.2 : 0);
    state.hopPhase = (state.hopPhase + safeDt * hopFreq) % (Math.PI * 200);
    const moveSpeedXZ = Math.hypot(targetX - state.pos.x, targetZ - state.pos.z);
    const activeWalkAmp = Math.min(1.0, moveSpeedXZ / Math.max(0.1, 0.35 * creatureScale));
    const idleHop = isSleeping
      ? 0.0
      : Math.abs(Math.sin(state.hopPhase)) * (0.032 + state.petEnergy * 0.055 + activeWalkAmp * 0.055);
    const impulseHop = Math.sin((1.0 - state.hopImpulse) * Math.PI) * state.hopImpulse * 0.36;
    const targetY = groundY + Math.min(0.95 * creatureScale, targetHoverY) + (idleHop + impulseHop) * creatureScale;

    state.targetPos.set(targetX, targetY, targetZ);
    const prevX = state.pos.x;
    const prevY = state.pos.y;
    const prevZ = state.pos.z;
    const dampSpeed = state.isGrabbed ? 18.0 : (state.handGuideTimer > 0 ? 6.4 : 3.2);
    state.pos.x = THREE.MathUtils.damp(state.pos.x, state.targetPos.x, dampSpeed, safeDt);
    state.pos.y = THREE.MathUtils.damp(state.pos.y, state.targetPos.y, state.isGrabbed ? 18.0 : 8.5, safeDt);
    state.pos.z = THREE.MathUtils.damp(state.pos.z, state.targetPos.z, dampSpeed, safeDt);

    // HARD SEPARATION BARRIER: never permit Ekotone & Puffik fur silhouettes to intersect ("Siamese twins" guard)
    const minSep = 2.45 * creatureScale;
    let sepDx = state.pos.x - creaturePos.x;
    let sepDz = state.pos.z - creaturePos.z;
    let sepDist = Math.hypot(sepDx, sepDz);
    if (sepDist < minSep) {
      if (sepDist < 1e-4) {
        sepDx = 1.0;
        sepDz = 0.2;
        sepDist = Math.hypot(sepDx, sepDz);
      }
      const scaleOut = minSep / sepDist;
      state.pos.x = creaturePos.x + sepDx * scaleOut;
      state.pos.z = creaturePos.z + sepDz * scaleOut;
      sepDist = minSep;
    }
    state.lastSeparationDist = sepDist;

    state.velocity.set(
      (state.pos.x - prevX) / safeDt,
      (state.pos.y - prevY) / safeDt,
      (state.pos.z - prevZ) / safeDt
    );

    root.position.copy(state.pos);

    // Update ground contact shadow & target ring right under Puffik's feet
    const liftHeight = Math.max(0, state.pos.y - groundY);
    const shadowScale = creatureScale * Math.max(0.55, 1.0 - liftHeight * 0.42);
    groundShadowMesh.position.set(state.pos.x, groundY - 0.37 * creatureScale, state.pos.z);
    groundShadowMesh.scale.setScalar(shadowScale);
    groundShadowMesh.visible = visible;

    const ringStrength = state.isGrabbed
      ? 0.85
      : state.pointerOver
        ? 0.65
        : (state.handGuideTimer > 0.05 ? 0.48 : 0.0);
    targetRingMat.opacity = THREE.MathUtils.damp(targetRingMat.opacity, ringStrength, 10.0, safeDt);
    targetRingMesh.position.set(state.pos.x, groundY - 0.355 * creatureScale, state.pos.z);
    targetRingMesh.scale.setScalar(creatureScale * (1.0 + Math.sin(elapsedTime * 4.5) * 0.04));
    targetRingMesh.rotation.y = elapsedTime * 0.8;
    targetRingMesh.visible = visible && targetRingMat.opacity > 0.02;

    // Proximity spark bridge when Puffik is within greeting distance (2.45..3.05 * scale)
    const showSparks = visible && !isSleeping && sepDist <= 3.15 * creatureScale;
    sparkMat.opacity = THREE.MathUtils.damp(sparkMat.opacity, showSparks ? 0.72 : 0.0, 5.0, safeDt);
    sparkPoints.visible = visible && sparkMat.opacity > 0.02;
    if (sparkPoints.visible) {
      const posArr = sparkGeo.attributes.position.array;
      for (let i = 0; i < SPARK_COUNT; i++) {
        const t = (i + 0.5) / SPARK_COUNT;
        const arc = Math.sin(t * Math.PI) * 0.42 * creatureScale;
        const swirl = elapsedTime * 2.8 + i * 0.75;
        posArr[i * 3] = THREE.MathUtils.lerp(creaturePos.x, state.pos.x, t) + Math.cos(swirl) * 0.08 * creatureScale;
        posArr[i * 3 + 1] = THREE.MathUtils.lerp(creaturePos.y, state.pos.y, t) + arc + Math.sin(swirl * 1.3) * 0.06 * creatureScale;
        posArr[i * 3 + 2] = THREE.MathUtils.lerp(creaturePos.z, state.pos.z, t) + Math.sin(swirl) * 0.08 * creatureScale;
      }
      sparkGeo.attributes.position.needsUpdate = true;
    }

    // Gaze orientation: turn toward guided hand / Ekotone during conversation / camera otherwise
    let gazeWorld = null;
    if (state.handGuideTimer > 0.05) {
      gazeWorld = state.handTargetWorld;
    } else if (state.hasGazeTarget) {
      gazeWorld = state.gazeTargetWorld;
    }
    const camZ = opts.cameraPos ? opts.cameraPos.z : 6.0;
    const lookDx = gazeWorld ? (gazeWorld.x - state.pos.x) : (creaturePos.x - state.pos.x) * 0.45;
    const lookDz = gazeWorld ? Math.max(0.5, gazeWorld.z - state.pos.z + 2.2) : Math.max(0.8, camZ - state.pos.z);
    const targetYaw = THREE.MathUtils.clamp(Math.atan2(lookDx, lookDz), -0.95, 0.95) + state.happySpin;
    root.rotation.y = THREE.MathUtils.damp(root.rotation.y, targetYaw, 6.8, safeDt);
    root.rotation.z = Math.sin(elapsedTime * 2.8) * (0.04 + state.petEnergy * 0.08) * (1.0 - state.sleepBlend);

    // Subtle face tilt toward gaze target
    if (gazeWorld) {
      _tmpGazeLocal.copy(gazeWorld);
      root.worldToLocal(_tmpGazeLocal);
      const pitchTilt = THREE.MathUtils.clamp(-_tmpGazeLocal.y * 0.14, -0.22, 0.22);
      const yawTilt = THREE.MathUtils.clamp(_tmpGazeLocal.x * 0.18, -0.28, 0.28);
      faceGroup.rotation.x = THREE.MathUtils.damp(faceGroup.rotation.x, pitchTilt, 7.0, safeDt);
      faceGroup.rotation.y = THREE.MathUtils.damp(faceGroup.rotation.y, yawTilt, 7.0, safeDt);
    } else {
      faceGroup.rotation.x = THREE.MathUtils.damp(faceGroup.rotation.x, 0, 6.0, safeDt);
      faceGroup.rotation.y = THREE.MathUtils.damp(faceGroup.rotation.y, 0, 6.0, safeDt);
    }

    // Squash & stretch breathing
    const breath = Math.sin(elapsedTime * (isSleeping ? 1.5 : 3.0));
    const stretch = 1.0 + state.hopImpulse * 0.15 + breath * 0.025;
    const squash = 1.0 / Math.sqrt(stretch);
    bodyMesh.scale.set(squash, stretch, squash);
    shellMesh.scale.set(squash, stretch, squash);
    strandMesh.scale.set(squash, stretch, squash);

    // Pom-pom tail & ears procedural second-order spring kinematics (reacting to microphone voice + AI speech + 3D touch)
    state.moodSurpriseTimer = Math.max(0, state.moodSurpriseTimer - safeDt);
    state.moodExcitedTimer = Math.max(0, state.moodExcitedTimer - safeDt);
    state.touchSideImpulse *= Math.exp(-safeDt * 4.5);
    state.touchTailBoost *= Math.exp(-safeDt * 1.9);
    state.earWiggleEnergy *= Math.exp(-safeDt * 1.8);
    state.curiousTilt *= Math.exp(-safeDt * 2.4);

    const rawVoiceSignal = Math.max(
      state.isUserSpeaking ? 0.35 + state.micVolume * 2.4 : state.micVolume * 2.0,
      state.isSpeaking ? 0.28 + state.speechViseme * 0.72 : 0.0,
      state.aiVoiceLevel * 0.75
    );
    state.micEnvelope = THREE.MathUtils.damp(state.micEnvelope, Math.min(1.25, rawVoiceSignal), 14.0, safeDt);

    const touchSignal = Math.max(state.petEnergy, state.touchTailBoost, state.pointerOver ? 0.32 : 0.0);
    const speedXZ = Math.hypot(state.velocity.x, state.velocity.z);
    const aeroTilt = THREE.MathUtils.clamp(speedXZ * 0.08, 0, 0.32);

    // 2nd-order tail spring: lively figure-eight wag on touch + attentive twitch on voice
    const wagFreq = isSleeping ? 1.5 : (7.8 + touchSignal * 10.5 + state.micEnvelope * 6.5);
    const wagAmp = isSleeping ? 0.08 : (0.18 + touchSignal * 0.56 + state.micEnvelope * 0.32);
    const targetTailYaw = Math.sin(elapsedTime * wagFreq) * wagAmp;
    const targetTailPitch = isSleeping
      ? -0.22
      : (0.06 + touchSignal * 0.38 + state.micEnvelope * 0.24 + Math.cos(elapsedTime * wagFreq * 2.0) * (0.08 + touchSignal * 0.14));

    const tailYaw = stepSecondOrderSpring(state.tailYawSpring, targetTailYaw, 110, 11.5, safeDt);
    const tailPitch = stepSecondOrderSpring(state.tailPitchSpring, targetTailPitch, 92, 10.5, safeDt);
    tailPivot.rotation.y = THREE.MathUtils.clamp(tailYaw, -0.95, 0.95);
    tailPivot.rotation.x = THREE.MathUtils.clamp(tailPitch, -0.45, 0.82);
    state.tailWagRate = Number((Math.abs(state.tailYawSpring.vel) + wagAmp).toFixed(2));

    state.tailRingSpinRate = THREE.MathUtils.damp(
      state.tailRingSpinRate,
      1.6 + touchSignal * 5.2 + state.micEnvelope * 4.5 + state.aiPulse * 3.8,
      6.0,
      safeDt
    );
    tailRingMesh.rotation.z = (tailRingMesh.rotation.z + state.tailRingSpinRate * safeDt) % (Math.PI * 200);
    const ringScale = 1.0 + state.micEnvelope * 0.22 + touchSignal * 0.16;
    tailRingMesh.scale.setScalar(ringScale);
    tailRingMat.opacity = Math.min(0.96, 0.42 + touchSignal * 0.32 + state.micEnvelope * 0.34 + state.aiPulse * 0.24);
    tailCoreMat.emissiveIntensity = 0.24 + touchSignal * 0.35 + state.micEnvelope * 0.45;

    // 2nd-order ear springs: radar perk on voice + asymmetric flutter on left/right fur touch
    const voicePerkX = isSleeping ? -0.28 : (state.micEnvelope * 0.42 + (state.aiThinking ? 0.16 : 0.0) - aeroTilt);
    const earForwardPos = stepSecondOrderSpring(state.earForwardSpring, voicePerkX, 130, 12.0, safeDt);

    for (const ear of earTufts) {
      const sidePress = state.pointerOver
        ? Math.max(0, state.touchSideImpulse * ear.side) * 0.28
        : 0.0;
      const voiceFlutter = state.micEnvelope * Math.sin(elapsedTime * 22.0 + ear.side * 1.4) * 0.24;
      const idleJitter = Math.sin(elapsedTime * (3.8 + state.earWiggleEnergy * 9.0) + ear.side) * (0.04 + state.earWiggleEnergy * 0.14);
      const baseAngle = -ear.side * (isSleeping ? 0.52 : 0.34 - state.micEnvelope * 0.12) + sidePress * ear.side;
      const targetEarZ = baseAngle + voiceFlutter + idleJitter;
      const earSpring = ear.side < 0 ? state.earSpringL : state.earSpringR;
      const solvedZ = stepSecondOrderSpring(earSpring, targetEarZ, 155, 13.0, safeDt);
      ear.pivot.rotation.z = THREE.MathUtils.clamp(solvedZ, -1.05, 1.05);
      ear.pivot.rotation.x = THREE.MathUtils.clamp(
        earForwardPos + Math.cos(elapsedTime * 15.0 + ear.side) * state.micEnvelope * 0.12,
        -0.55,
        0.65
      );
      earTuftMat.emissiveIntensity = 0.16 + state.micEnvelope * 0.42 + touchSignal * 0.22;
    }
    state.earSpringEnergy = Number(Math.min(1.0, (Math.abs(state.earSpringL.vel) + Math.abs(state.earSpringR.vel)) * 0.12 + state.micEnvelope * 0.6).toFixed(2));

    // Chest Crystal Gem synced with AI & Voice & Touch
    const gemEnergy = state.aiThinking ? 0.85 : Math.max(state.aiPulse, state.petEnergy * 0.45, state.micEnvelope * 0.65);
    chestGemMesh.rotation.y = elapsedTime * (1.2 + gemEnergy * 3.5);
    chestGemMat.color.setHex(state.aiThinking ? 0xfbbf24 : state.isUserSpeaking ? 0x22d3ee : 0x38bdf8);
    chestGemMat.emissive.setHex(state.aiThinking ? 0xf59e0b : state.isUserSpeaking ? 0x06b6d4 : 0x0ea5e9);
    chestGemMat.emissiveIntensity = 0.42 + Math.sin(elapsedTime * 4.2) * 0.14 + gemEnergy * 0.95;

    // Resolve Dynamic Sapphire Eyes Mood (manual override or autonomous state resolution)
    let resolvedMood = 'calm';
    if (state.eyeMoodOverride && state.eyeMoodOverride !== 'auto' && EYE_MOOD_PRESETS[state.eyeMoodOverride]) {
      resolvedMood = state.eyeMoodOverride;
    } else if (isSleeping) {
      resolvedMood = 'sleepy';
    } else if (state.moodSurpriseTimer > 0.05) {
      resolvedMood = 'surprised';
    } else if (state.moodExcitedTimer > 0.05 || state.boopWave > 0.45) {
      resolvedMood = 'excited';
    } else if (state.aiThinking || state.aiPulse > 0.45) {
      resolvedMood = 'thinking';
    } else if (state.isUserSpeaking || state.micEnvelope > 0.24) {
      resolvedMood = 'listening';
    } else if (state.petEnergy > 0.34 || state.isGrabbed) {
      resolvedMood = 'happy';
    } else if (state.handGuideTimer > 0.05 || state.pointerOver || state.hasGazeTarget) {
      resolvedMood = 'curious';
    }
    state.activeEyeMood = resolvedMood;
    const moodCfg = EYE_MOOD_PRESETS[resolvedMood] || EYE_MOOD_PRESETS.calm;

    if (moodCfg.variant !== state.lastIrisVariant && irisTextures[moodCfg.variant]) {
      irisMaterial.map = irisTextures[moodCfg.variant];
      irisMaterial.needsUpdate = true;
      state.lastIrisVariant = moodCfg.variant;
    }

    _tmpColorIris.set(moodCfg.irisTint);
    _tmpColorGlow.set(moodCfg.glowColor);
    _tmpColorBlush.set(moodCfg.blushColor);
    state.eyeCurColor.lerp(_tmpColorIris, Math.min(1, safeDt * 7.5));
    state.eyeCurGlowColor.lerp(_tmpColorGlow, Math.min(1, safeDt * 7.5));
    state.eyeCurBlushColor.lerp(_tmpColorBlush, Math.min(1, safeDt * 7.5));
    irisMaterial.color.copy(state.eyeCurColor);
    irisGlowMaterial.color.copy(state.eyeCurGlowColor);
    blushMat.color.copy(state.eyeCurBlushColor);

    state.eyeCurGlowOpacity = THREE.MathUtils.damp(state.eyeCurGlowOpacity, moodCfg.glowOpacity, 7.0, safeDt);
    state.eyeCurPupilScale = THREE.MathUtils.damp(state.eyeCurPupilScale, moodCfg.pupilScale, 8.0, safeDt);
    state.eyeCurStarOpacity = THREE.MathUtils.damp(state.eyeCurStarOpacity, moodCfg.starOpacity, 8.0, safeDt);
    state.eyeCurLidBias = THREE.MathUtils.damp(state.eyeCurLidBias, moodCfg.lidBias, 7.5, safeDt);
    state.eyeCurBrowRaise = THREE.MathUtils.damp(state.eyeCurBrowRaise, moodCfg.browRaise, 8.0, safeDt);
    state.eyeCurBrowTilt = THREE.MathUtils.damp(state.eyeCurBrowTilt, moodCfg.browTilt, 8.0, safeDt);
    state.eyeCurBlushBoost = THREE.MathUtils.damp(state.eyeCurBlushBoost, moodCfg.blushBoost, 6.0, safeDt);

    // Articulated eyelids, sapphire iris tracking, dynamic pupil dilation & crystal star catchlights
    state.blinkTimer += safeDt;
    let blinkClose = 0.0;
    if (state.blinkTimer > state.nextBlink) {
      const p = (state.blinkTimer - state.nextBlink) / 0.16;
      if (p < 1.0) {
        blinkClose = Math.sin(p * Math.PI);
      } else {
        state.blinkTimer = 0.0;
        state.nextBlink = 1.9 + Math.random() * 2.6;
      }
    }
    const totalLidClose = THREE.MathUtils.clamp(
      Math.max(blinkClose, state.sleepBlend, state.eyeCurLidBias + state.petEnergy * 0.22),
      -0.14,
      1.0
    );
    const lightPupilComp = Math.min(0.24, (sharedUniforms.uKeyLightIntensity.value - 1.0) * 0.14);
    const micPulsePupil = state.micEnvelope * 0.10 * Math.sin(elapsedTime * 11.0);
    const finalPupilScale = THREE.MathUtils.clamp(state.eyeCurPupilScale + micPulsePupil - lightPupilComp, 0.56, 1.38);

    const irisLookX = THREE.MathUtils.clamp(faceGroup.rotation.y * 0.045, -0.012, 0.012);
    const irisLookY = THREE.MathUtils.clamp(-faceGroup.rotation.x * 0.04, -0.01, 0.01);
    const glowPulse = state.eyeCurGlowOpacity * (0.86 + 0.18 * Math.sin(elapsedTime * (resolvedMood === 'thinking' ? 7.0 : 3.2)) + state.micEnvelope * 0.22);
    irisGlowMaterial.opacity = THREE.MathUtils.clamp(glowPulse * (1.0 - state.sleepBlend * 0.7), 0.04, 0.95);
    starCatchMat.opacity = THREE.MathUtils.clamp(state.eyeCurStarOpacity * (1.0 - state.sleepBlend), 0.0, 0.96);

    for (const eye of eyes) {
      eye.eyelid.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.56, 0.06, totalLidClose);
      eye.iris.position.x = irisLookX;
      eye.iris.position.y = -0.004 + irisLookY;
      eye.irisGlow.position.x = irisLookX;
      eye.irisGlow.position.y = -0.004 + irisLookY;
      eye.irisGlow.scale.setScalar(1.0 + state.micEnvelope * 0.08);
      eye.pupil.position.x = irisLookX * 1.15;
      eye.pupil.position.y = -0.004 + irisLookY * 1.15;
      eye.pupil.scale.setScalar(finalPupilScale);

      const sparkleScale = 1.0 - state.sleepBlend * 0.85;
      eye.catchMain.scale.setScalar(sparkleScale);
      eye.catchSub.scale.setScalar(sparkleScale);
      eye.starCatch.scale.setScalar(sparkleScale * (0.85 + Math.sin(elapsedTime * 6.5 + eye.side) * 0.15));
      eye.starCatch.rotation.z = elapsedTime * 1.35 * eye.side;

      eye.brow.position.y = 0.105 + state.eyeCurBrowRaise + (state.earWiggleEnergy > 0.2 ? 0.008 : 0);
      eye.brow.rotation.z = Math.PI * 0.5 - eye.side * state.eyeCurBrowTilt + state.curiousTilt * 0.22;
    }
    faceGroup.rotation.z = THREE.MathUtils.damp(faceGroup.rotation.z, state.curiousTilt, 6.0, safeDt);
    blushMat.opacity = THREE.MathUtils.clamp(0.42 + state.petEnergy * 0.30 + state.eyeCurBlushBoost + (state.isSpeaking ? 0.12 : 0), 0.18, 0.92);

    // Viseme mouth animation when Puffik speaks
    const mouthOpen = state.isSpeaking ? Math.max(0.18, state.speechViseme) : 0.0;
    speakMouthMat.opacity = THREE.MathUtils.damp(speakMouthMat.opacity, mouthOpen > 0.05 ? 0.92 : 0.0, 14.0, safeDt);
    speakMouthMesh.scale.set(
      1.0 + mouthOpen * 0.4,
      0.25 + mouthOpen * 1.15,
      1.0
    );
    smileMesh.visible = speakMouthMat.opacity < 0.35;

    // Analytical fur inertia
    state.inertia.set(
      Math.sin(elapsedTime * 2.2) * 0.035 - state.velocity.x * 0.025,
      -0.14 - state.hopImpulse * 0.26 - state.velocity.y * 0.02,
      Math.cos(elapsedTime * 1.9) * 0.035 - state.velocity.z * 0.025
    );
    sharedUniforms.uTime.value = elapsedTime;
    sharedUniforms.uCosmicWave.value = elapsedTime;
    sharedUniforms.uSleepDim.value = state.sleepBlend;
    sharedUniforms.uBoopShockwave.value = Math.max(state.boopWave, ekotoneBoop * 0.45);
    sharedUniforms.uWebGLInertia.value.copy(state.inertia);

    const qTel = opts?.quantumTelemetry;
    if (qTel && qTel.symbiosis?.furModulation && (qTel.furSimActive || qTel.entanglement > 0.08 || qTel.recentCollapse)) {
      const targetActive = qTel.furSimActive ? 1.0 : Math.min(0.65, qTel.entanglement * 0.7 + (qTel.recentCollapse ? 0.5 : 0));
      sharedUniforms.uQuantumActive.value = targetActive;
      sharedUniforms.uQuantumSuperposition.value = qTel.superposition1 ?? qTel.superposition ?? 0.0;
      sharedUniforms.uQuantumEntanglement.value = qTel.entanglement ?? 0.0;
      sharedUniforms.uQuantumPhase.value = qTel.phaseRad1 ?? qTel.phaseRad ?? 0.0;
      sharedUniforms.uQuantumEigenBias.value = qTel.eigenBias1 ?? 1.0;
      sharedUniforms.uQuantumCoherence.value = qTel.coherenceFactor ?? 1.0;
      sharedUniforms.uQuantumRabiFreq.value = qTel.rabiFreqHz ?? 0.75;
      sharedUniforms.uQuantumCollapseFlash.value = qTel.collapsePulse ?? 0.0;
    } else {
      sharedUniforms.uQuantumActive.value = 0.0;
      sharedUniforms.uQuantumCollapseFlash.value = 0.0;
    }
  }

  function getStateSnapshot() {
    const moodMeta = EYE_MOOD_PRESETS[state.activeEyeMood] || EYE_MOOD_PRESETS.calm;
    return {
      visible,
      formationMode: state.formationMode,
      isSleeping: state.independentSleep,
      isGrabbed: state.isGrabbed,
      isHandGuided: state.handGuideTimer > 0.05,
      isSpeaking: state.isSpeaking,
      isPetted: state.pointerOver || state.petEnergy > 0.32,
      petEnergy: Number(state.petEnergy.toFixed(2)),
      eyeMood: state.activeEyeMood,
      eyeMoodOverride: state.eyeMoodOverride,
      eyeMoodLabel: moodMeta.label,
      micVolume: Number(state.micVolume.toFixed(3)),
      isUserSpeaking: state.isUserSpeaking,
      earSpringEnergy: state.earSpringEnergy,
      tailWagRate: state.tailWagRate,
      separationDist: Number(state.lastSeparationDist.toFixed(2)),
      scale: Number(state.lastCreatureScale.toFixed(2)),
      normalizedDistance: Number((state.lastSeparationDist / Math.max(0.15, state.lastCreatureScale)).toFixed(2)),
      pos: {
        x: Number(state.pos.x.toFixed(3)),
        y: Number(state.pos.y.toFixed(3)),
        z: Number(state.pos.z.toFixed(3))
      }
    };
  }

  function dispose() {
    bodyGeometry.dispose();
    shellGeometry.dispose();
    strandGeometry.dispose();
    templateGeo.dispose();
    tailGeo.dispose();
    tailTipGeo.dispose();
    tailRingGeo.dispose();
    earTuftGeo.dispose();
    chestGemGeo.dispose();
    cheekTuftGeo.dispose();
    pawPadGeo.dispose();
    eyeballGeo.dispose();
    irisGeo.dispose();
    irisGlowGeo.dispose();
    pupilGeo.dispose();
    catchGeo.dispose();
    catchSubGeo.dispose();
    starCatchGeo.dispose();
    eyelidGeo.dispose();
    browGeo.dispose();
    blushGeo.dispose();
    noseGeo.dispose();
    smileGeo.dispose();
    speakMouthGeo.dispose();
    shadowGeo.dispose();
    targetRingGeo.dispose();
    sparkGeo.dispose();

    shellMaterial.dispose();
    strandMaterial.dispose();
    skinMaterial.dispose();
    tailCoreMat.dispose();
    tailRingMat.dispose();
    earTuftMat.dispose();
    chestGemMat.dispose();
    cheekTuftMat.dispose();
    pawPadMat.dispose();
    eyeMaterial.dispose();
    irisMaterial.dispose();
    irisGlowMaterial.dispose();
    Object.values(irisTextures).forEach((tex) => {
      if (tex) tex.dispose();
    });
    if (starTexture) starTexture.dispose();
    pupilMaterial.dispose();
    catchMat.dispose();
    starCatchMat.dispose();
    eyelidMaterial.dispose();
    browMat.dispose();
    blushMat.dispose();
    noseMat.dispose();
    smileMat.dispose();
    speakMouthMat.dispose();
    if (shadowTexture) shadowTexture.dispose();
    shadowMat.dispose();
    targetRingMat.dispose();
    sparkMat.dispose();

    scene.remove(root);
    scene.remove(groundShadowMesh);
    scene.remove(targetRingMesh);
    scene.remove(sparkPoints);
  }

  return {
    root,
    bodyMesh,
    faceGroup,
    sharedUniforms,
    getHitMesh: () => bodyMesh,
    isVisible: () => visible,
    setVisible,
    triggerBoop,
    triggerMiniPirouette,
    triggerSpeechEvolutionCelebration,
    triggerMutualGreeting,
    triggerPlayfulNudge,
    triggerSpeechMemoryReaction,
    setAiActivityPulse,
    setVoiceActivityInput,
    setEyeMood,
    cycleEyeMood,
    getEyeMoodInfo,
    triggerSummonHop,
    triggerPetting,
    setPointerInteraction,
    setGrabbed,
    updateGrabPosition,
    setHandGuideTarget,
    setFormationMode,
    cycleFormationMode,
    setGazeTarget,
    setSpeechViseme,
    setIndependentSleep,
    setPerformanceMode,
    syncLighting,
    update,
    getStateSnapshot,
    getWorldCenter: (out = new THREE.Vector3()) => out.copy(state.pos),
    getHeadWorldPosition: (out = new THREE.Vector3()) => {
      faceGroup.getWorldPosition(out);
      out.y += 0.34 * state.lastCreatureScale;
      return out;
    },
    dispose
  };
}
