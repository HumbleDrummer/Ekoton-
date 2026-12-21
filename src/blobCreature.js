// @ts-nocheck -- TODO: migrate to strict checkJs
import * as THREE from 'three';

/**
 * Evaluates the anatomical follicle growth mask at a local position on the blob surface.
 * Returns a float in [0.0, 1.0]:
 * - 0.0 inside eye sockets and mouth recess (prevents hair from poking through eyes/mouth)
 * - Smoothly tapers (0.2 -> 1.0) around the eye rims, nose bridge, and paw pads
 * - Slightly longer/fluffier (1.15) on the cheek tufts, chest fluff, and ear tips
 */
export function evaluateFollicleMask(x, y, z) {
  // Left and right eye centers in local space
  const lx = x + 0.31;
  const rx = x - 0.31;
  const ey = y - 0.16;
  const ez = z - 0.88;

  const distLeftEye = Math.sqrt(lx * lx + ey * ey * 1.1 + ez * ez);
  const distRightEye = Math.sqrt(rx * rx + ey * ey * 1.1 + ez * ez);
  const minEyeDist = Math.min(distLeftEye, distRightEye);

  // Tightly match the cornea radius (r < 0.145 = 0), then transition immediately
  // into short velvety eyelash/brow fuzz (0.28 -> 1.0) so there is NO bald skin ring!
  if (minEyeDist < 0.145) {
    return 0.0;
  }
  const eyeMask = 0.28 + 0.72 * smoothstep(0.145, 0.25, minEyeDist);

  // Empathetically contoured mouth & wide smile mask
  // Follows the curved shape of the smile so fur parts softly and naturally around the wide smile
  const smileYCurve = (y - 0.012) - (x * x) * 0.36; // curves up at mouth corners
  const mx = x / 2.05; // gracefully covers wide smile up to x ~ +/- 0.24
  const my = smileYCurve * 1.5;
  const mz = z - 0.98;
  const distMouth = Math.sqrt(mx * mx + my * my + mz * mz);
  const mouthMask = 0.20 + 0.80 * smoothstep(0.068, 0.185, distMouth);

  // Bottom belly contact pad taper
  const bottomMask = smoothstep(-1.05, -0.72, y);

  // Extra fluff boost on cheeks and chest tuft
  const cheekDist = Math.min(
    Math.hypot(x + 0.56, y - 0.02, z - 0.68),
    Math.hypot(x - 0.56, y - 0.02, z - 0.68)
  );
  const cheekFluff = 1.0 + 0.22 * (1.0 - smoothstep(0.0, 0.42, cheekDist));

  return Math.max(0.0, Math.min(1.25, eyeMask * mouthMask * bottomMask * cheekFluff));
}

/**
 * Computes the biological grooming flow tangent vector on the blob surface.
 * Hairs part naturally from a crown whorl at the top of the head, sweep around
 * the eye sockets, and flow downward with a subtle cheek/belly swirl.
 */
export function evaluateGroomFlow(x, y, z, nx, ny, nz) {
  // Base gravity/growth direction from crown (0, 1.05, 0.1)
  let fx = x * 0.25;
  let fy = -0.85;
  let fz = (z - 0.15) * 0.25;

  // Sweep tangentially around the left and right eyes like real facial fur
  const eyeCenters = [
    [-0.33, 0.17, 0.86],
    [0.33, 0.17, 0.86]
  ];
  for (let i = 0; i < 2; i++) {
    const [ex, ey, ez] = eyeCenters[i];
    const dx = x - ex;
    const dy = y - ey;
    const dz = z - ez;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-5;
    if (d < 0.48) {
      const influence = (1.0 - d / 0.48) * 0.85;
      fx += (dx / d) * influence;
      fy += (dy / d) * influence * 0.6;
      fz += (dz / d) * influence * 0.3;
    }
  }

  // Sweep naturally around the smiling muzzle
  const distMuzzle = Math.hypot(x, y - 0.01, z - 1.0);
  if (distMuzzle < 0.36) {
    const muzzleInfluence = (1.0 - distMuzzle / 0.36) * 0.42;
    fx += Math.sign(x || 0.001) * muzzleInfluence * 0.38;
    fy -= muzzleInfluence * 0.18;
  }

  // Project onto the tangent plane orthogonal to surface normal N
  const dotFN = fx * nx + fy * ny + fz * nz;
  let tx = fx - dotFN * nx;
  let ty = fy - dotFN * ny;
  let tz = fz - dotFN * nz;
  const len = Math.sqrt(tx * tx + ty * ty + tz * tz);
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

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0.0, Math.min(1.0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3.0 - 2.0 * t);
}

/**
 * Sculpt a unit sphere vertex into our cute "Mochi-Puff" blob creature with
 * chubby pear cheeks, perky ears, stubby side arms, and recessed eye sockets.
 */
function sculptBlobPosition(u, v, w) {
  let x = u;
  let y = v;
  let z = w;

  // 1. Pear/Mochi silhouette: chubby lower cheeks & belly, slightly tapered crown
  const bellyWidth = 1.0 + 0.22 * Math.exp(-Math.pow((y + 0.24) / 0.55, 2.0));
  const cheekPuff = 1.0 + 0.14 * Math.exp(-Math.pow((y + 0.05) / 0.38, 2.0)) * Math.max(0, z);
  x *= bellyWidth * cheekPuff;
  z *= (0.94 + 0.12 * Math.exp(-Math.pow((y + 0.22) / 0.6, 2.0)));
  y *= 0.96;

  // Slightly flatten the base so Mochi-Puff sits cozily on the ground
  if (y < -0.55) {
    const t = (-0.55 - y) / 0.45;
    y = -0.55 - Math.tanh(t * 1.15) * 0.32;
  }

  // 2. Perky sculptural ears on top-left and top-right
  const leftEarDir = normalize3(-0.46, 0.86, 0.06);
  const rightEarDir = normalize3(0.46, 0.86, 0.06);
  const dotLEar = Math.max(0.0, u * leftEarDir[0] + v * leftEarDir[1] + w * leftEarDir[2]);
  const dotREar = Math.max(0.0, u * rightEarDir[0] + v * rightEarDir[1] + w * rightEarDir[2]);
  const earProfile = Math.pow(Math.max(dotLEar, dotREar), 14.0) * 0.44;
  x += u * earProfile * 0.75;
  y += v * earProfile * 1.15;
  z += w * earProfile * 0.55;

  // 3. Cute stubby side nubbins (little arms)
  const leftArmDir = normalize3(-0.94, -0.08, 0.28);
  const rightArmDir = normalize3(0.94, -0.08, 0.28);
  const dotLArm = Math.max(0.0, u * leftArmDir[0] + v * leftArmDir[1] + w * leftArmDir[2]);
  const dotRArm = Math.max(0.0, u * rightArmDir[0] + v * rightArmDir[1] + w * rightArmDir[2]);
  const armProfile = Math.pow(Math.max(dotLArm, dotRArm), 18.0) * 0.24;
  x += u * armProfile * 1.1;
  y += v * armProfile * 0.6;
  z += w * armProfile * 0.9;

  // 4. Subtle anatomical eye socket indentation so the glossy eyes sit nested inside the plush fur
  const lx = x + 0.33;
  const rx = x - 0.33;
  const ey = y - 0.17;
  const ez = z - 0.86;
  const dEye = Math.min(
    Math.sqrt(lx * lx + ey * ey + ez * ez),
    Math.sqrt(rx * rx + ey * ey + ez * ez)
  );
  if (dEye < 0.32) {
    const indent = (1.0 - smoothstep(0.0, 0.32, dEye)) * 0.065;
    z -= indent;
  }

  return [x, y, z];
}

function normalize3(x, y, z) {
  const l = Math.sqrt(x * x + y * y + z * z) || 1.0;
  return [x / l, y / l, z / l];
}

/**
 * Builds the continuous organic blob geometry with baked vertex attributes:
 * - `aFollicleMask`: float [0..1.25] controlling fur length & density mask
 * - `aGroomTangent`: vec3 biological fur flow direction
 */
export function createOrganicBlobGeometry(widthSegments = 96, heightSegments = 72) {
  const geom = new THREE.SphereGeometry(1.0, widthSegments, heightSegments);
  const posAttr = geom.attributes.position;
  const count = posAttr.count;

  for (let i = 0; i < count; i++) {
    const u = posAttr.getX(i);
    const v = posAttr.getY(i);
    const w = posAttr.getZ(i);
    const [sx, sy, sz] = sculptBlobPosition(u, v, w);
    posAttr.setXYZ(i, sx, sy, sz);
  }

  geom.computeVertexNormals();

  const normAttr = geom.attributes.normal;
  const follicleMaskArray = new Float32Array(count);
  const groomTangentArray = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);

    follicleMaskArray[i] = evaluateFollicleMask(x, y, z);
    const [tx, ty, tz] = evaluateGroomFlow(x, y, z, nx, ny, nz);
    groomTangentArray[i * 3] = tx;
    groomTangentArray[i * 3 + 1] = ty;
    groomTangentArray[i * 3 + 2] = tz;
  }

  geom.setAttribute('aFollicleMask', new THREE.BufferAttribute(follicleMaskArray, 1));
  geom.setAttribute('aGroomTangent', new THREE.BufferAttribute(groomTangentArray, 3));

  return geom;
}

/**
 * Creates the complete Stylized Blob Creature group ("Mochi-Puff"):
 * - Base velvety under-skin mesh
 * - Multi-layered glossy 3D eyes with iris, pupil tracking, and dual catchlights
 * - Rosy translucent cheek blush patches
 * - Cute sculpted cat-like smile/mouth & nose bean
 * - Interactive boop/jump & breathing physics state
 */
export function createBlobCreature() {
  const root = new THREE.Group();
  root.name = 'MochiPuffCreature';

  const bodyGeometry = createOrganicBlobGeometry(96, 72);

  // Under-skin velvety material (visible at roots and around eyes/mouth)
  const skinMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a3248'),
    roughness: 0.78,
    metalness: 0.02
  });

  const bodyMesh = new THREE.Mesh(bodyGeometry, skinMaterial);
  bodyMesh.name = 'BlobBodyMesh';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // Facial features container so eyes, blush, and nose move with head tilt
  const faceGroup = new THREE.Group();
  faceGroup.name = 'FacialFeatures';
  root.add(faceGroup);

  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#120d1a'),
    roughness: 0.04,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    reflectivity: 1.0
  });

  const irisMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#3d285c')
  });

  const highlightMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffffff')
  });

  const warmHighlightMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ffe4f2')
  });

  const eyes = [];
  const brows = [];
  const eyeSides = [-1, 1];

  const browMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#2d1638'),
    roughness: 0.48,
    metalness: 0.04,
    clearcoat: 0.35
  });

  for (const side of eyeSides) {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * 0.31, 0.16, 0.94);
    eyePivot.rotation.y = side * 0.22;
    eyePivot.rotation.x = -0.06;

    // Dark glossy cornea
    const eyeballGeo = new THREE.SphereGeometry(0.17, 32, 24);
    eyeballGeo.scale(0.96, 1.08, 0.68);
    const eyeball = new THREE.Mesh(eyeballGeo, eyeMaterial);
    eyePivot.add(eyeball);

    // Warm violet-amber lower iris crescent
    const irisGeo = new THREE.SphereGeometry(0.12, 24, 16);
    irisGeo.scale(0.92, 0.95, 0.38);
    const iris = new THREE.Mesh(irisGeo, irisMaterial);
    iris.position.set(0, -0.02, 0.086);
    eyePivot.add(iris);

    // Primary large anime catchlight (top-inner)
    const catchlightMainGeo = new THREE.SphereGeometry(0.045, 16, 12);
    catchlightMainGeo.scale(1.0, 1.18, 0.32);
    const catchlightMain = new THREE.Mesh(catchlightMainGeo, highlightMat);
    catchlightMain.position.set(-side * 0.042, 0.052, 0.112);
    eyePivot.add(catchlightMain);

    // Secondary lower rim catchlight
    const catchlightSubGeo = new THREE.SphereGeometry(0.023, 14, 10);
    catchlightSubGeo.scale(1.0, 1.0, 0.32);
    const catchlightSub = new THREE.Mesh(catchlightSubGeo, warmHighlightMat);
    catchlightSub.position.set(side * 0.048, -0.052, 0.11);
    eyePivot.add(catchlightSub);

    faceGroup.add(eyePivot);
    eyes.push({
      pivot: eyePivot,
      basePos: eyePivot.position.clone(),
      baseRotY: side * 0.22,
      baseRotX: -0.06,
      catchlightMain,
      catchlightSub,
      iris,
      side
    });

    // Sculpted 3D brow arch nestled softly above each eye for readable AR emotional poses
    const browGeo = new THREE.TorusGeometry(0.105, 0.016, 10, 22, Math.PI * 0.62);
    const browMesh = new THREE.Mesh(browGeo, browMaterial);
    browMesh.position.set(side * 0.31, 0.37, 0.92);
    browMesh.rotation.y = side * 0.22;
    browMesh.rotation.z = Math.PI * 0.19 - side * 0.08;
    faceGroup.add(browMesh);
    brows.push({
      mesh: browMesh,
      basePos: browMesh.position.clone(),
      baseRotZ: Math.PI * 0.19 - side * 0.08,
      side
    });
  }

  // Rosy glowing blush ovals nestled right below the eyes on the plush cheeks
  const blushes = [];
  const blushMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#ff5c93'),
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  });

  for (const side of eyeSides) {
    const blushGeo = new THREE.SphereGeometry(0.12, 20, 16);
    blushGeo.scale(1.4, 0.75, 0.35);
    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * 0.49, 0.0, 0.96);
    blush.rotation.y = side * 0.34;
    blush.rotation.z = -side * 0.1;
    faceGroup.add(blush);
    blushes.push({
      mesh: blush,
      basePos: blush.position.clone(),
      side
    });
  }

  // Soft, sculpted velvet-sheen pillowy nose button with physical shading & subtle specular highlight
  const noseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ff8fb1'),
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.22,
    reflectivity: 0.8
  });
  const noseGeo = new THREE.SphereGeometry(0.052, 24, 18);
  noseGeo.scale(1.22, 0.92, 0.82);
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, 0.072, 1.055);
  faceGroup.add(nose);

  // =========================================================================
  // EMPATHETIC SMILE & MOUTH RIG (NeuroSmile Engine)
  // Generates a much wider, delightfully warm, empathetic and lively expression
  // with dynamic mouth opening, soft pink tongue, uplifted corner dimples,
  // and real-time micro-dynamics (breathing, petting purr, boop giggles).
  // =========================================================================
  const smileGroup = new THREE.Group();
  smileGroup.name = 'EmpatheticSmileRig';
  smileGroup.position.set(0, 0.024, 1.048);
  faceGroup.add(smileGroup);

  const smileLipMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#350c29'),
    roughness: 0.32,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.15
  });

  const mouthCavityMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#220518'),
    roughness: 0.88,
    metalness: 0.0
  });

  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ff6f98'),
    roughness: 0.35,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2
  });

  const dimpleMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#4c143a')
  });

  // 1. Sleek philtrum connector from nose base to cupid's bow
  const philtrumGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.026, 12);
  const philtrum = new THREE.Mesh(philtrumGeo, smileLipMat);
  philtrum.position.set(0, 0.022, 0.004);
  smileGroup.add(philtrum);

  // 2. Wide smiling upper lip wings (left and right curved arches)
  const lipWings = [];
  const dimpleMeshes = [];

  for (const side of eyeSides) {
    // Upper lip arched wing
    const wingGeo = new THREE.TorusGeometry(0.078, 0.0125, 12, 28, Math.PI * 0.95);
    const wing = new THREE.Mesh(wingGeo, smileLipMat);
    wing.position.set(side * 0.062, 0.006, 0.002);
    wing.rotation.x = Math.PI + 0.15;
    wing.rotation.y = side * 0.22;
    wing.rotation.z = -side * 0.08;
    smileGroup.add(wing);
    lipWings.push({ wing, side, basePos: wing.position.clone() });

    // Uplifted cheerful corner dimple bead nestled into the chubby cheek
    const dimpleGeo = new THREE.SphereGeometry(0.0135, 14, 10);
    const dimple = new THREE.Mesh(dimpleGeo, dimpleMat);
    dimple.position.set(side * 0.138, 0.024, -0.008);
    smileGroup.add(dimple);
    dimpleMeshes.push({ dimple, side, basePos: dimple.position.clone() });
  }

  // 3. Inner mouth cavity (reveals with dark warm wine depth when smiling happily or open)
  const cavityGeo = new THREE.SphereGeometry(0.086, 24, 18);
  const mouthCavity = new THREE.Mesh(cavityGeo, mouthCavityMat);
  mouthCavity.position.set(0, -0.010, -0.014);
  mouthCavity.scale.set(1.15, 0.55, 0.35);
  smileGroup.add(mouthCavity);

  // 4. Cute soft pillowy pink tongue nestled inside the open smile
  const tongueGeo = new THREE.SphereGeometry(0.046, 18, 14);
  const tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
  tongueMesh.position.set(0, -0.024, 0.004);
  tongueMesh.scale.set(1.05, 0.62, 0.45);
  smileGroup.add(tongueMesh);

  // 5. Lower lip under-arch framing the open joyful grin
  const lowerLipGeo = new THREE.TorusGeometry(0.072, 0.010, 10, 24, Math.PI * 0.88);
  const lowerLip = new THREE.Mesh(lowerLipGeo, smileLipMat);
  lowerLip.position.set(0, -0.030, -0.004);
  lowerLip.rotation.x = 0.18;
  smileGroup.add(lowerLip);

  // =========================================================================
  // 3D ACCESSORIES RIG (Przymierzalnia Akcesoriów Sklepu)
  // Pozwala na przymierzanie i noszenie przedmiotów zakupionych w sklepie 3D
  // =========================================================================
  const accessoriesGroup = new THREE.Group();
  accessoriesGroup.name = 'Creature3DAccessories';
  root.add(accessoriesGroup);

  const equippedAccessories = new Set();
  const accessoryMeshes = {};

  // 1. Złota Korona Plazmatyczna (plasma_crown)
  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 1.12, 0.05);
  crownGroup.visible = false;

  const crownGoldMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffb700'),
    emissive: new THREE.Color('#ff8c00'),
    emissiveIntensity: 0.35,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });

  const crownGemMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#00ffff')
  });

  // Obręcz korony
  const crownBandGeo = new THREE.CylinderGeometry(0.32, 0.28, 0.08, 24, 1, true);
  const crownBand = new THREE.Mesh(crownBandGeo, crownGoldMat);
  crownGroup.add(crownBand);

  // 5 szpiców korony
  const spikeCount = 5;
  for (let i = 0; i < spikeCount; i++) {
    const angle = (i / spikeCount) * Math.PI * 2;
    const spikeGeo = new THREE.ConeGeometry(0.065, i % 2 === 0 ? 0.28 : 0.20, 12);
    const spike = new THREE.Mesh(spikeGeo, crownGoldMat);
    spike.position.set(Math.sin(angle) * 0.30, 0.12, Math.cos(angle) * 0.30);
    spike.rotation.y = angle;
    crownGroup.add(spike);

    // Błyszczący kryształek na czubku
    const gemGeo = new THREE.SphereGeometry(0.024, 8, 8);
    const gem = new THREE.Mesh(gemGeo, crownGemMat);
    gem.position.set(Math.sin(angle) * 0.30, 0.24 + (i % 2 === 0 ? 0.04 : 0), Math.cos(angle) * 0.30);
    crownGroup.add(gem);
  }
  accessoriesGroup.add(crownGroup);
  accessoryMeshes['plasma_crown'] = crownGroup;

  // 2. Kosmiczny Amulet Kwantowy (star_amulet)
  const amuletGroup = new THREE.Group();
  amuletGroup.position.set(0, -0.32, 1.02);
  amuletGroup.visible = false;

  const crystalGeo = new THREE.OctahedronGeometry(0.12, 0);
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#00e5ff'),
    emissive: new THREE.Color('#0055ff'),
    emissiveIntensity: 0.75,
    roughness: 0.05,
    metalness: 0.1,
    transmission: 0.85,
    ior: 1.6
  });
  const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
  amuletGroup.add(crystalMesh);

  // Pierścień grawitacyjny wokół amuletu
  const ringGeo = new THREE.TorusGeometry(0.18, 0.016, 12, 32);
  const ringMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffd700'),
    metalness: 0.9,
    roughness: 0.2
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  amuletGroup.add(ringMesh);
  accessoriesGroup.add(amuletGroup);
  accessoryMeshes['star_amulet'] = amuletGroup;

  // 3. Holograficzny Cyber-Wizjer (cyber_visor)
  const visorGroup = new THREE.Group();
  visorGroup.position.set(0, 0.17, 1.01);
  visorGroup.visible = false;

  const visorGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.16, 32, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ff00aa'),
    emissive: new THREE.Color('#ff0055'),
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.65,
    roughness: 0.1,
    metalness: 0.1,
    side: THREE.DoubleSide
  });
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorGroup.add(visorMesh);

  // Neonowa linia skanera HUD
  const scanlineGeo = new THREE.BoxGeometry(0.72, 0.012, 0.02);
  const scanlineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#00ffff') });
  const scanline = new THREE.Mesh(scanlineGeo, scanlineMat);
  scanline.position.set(0, 0, 0.46);
  visorGroup.add(scanline);
  accessoriesGroup.add(visorGroup);
  accessoryMeshes['cyber_visor'] = visorGroup;

  // 4. Skrzydła Próżni Grawitacyjnej (void_wings)
  const wingsGroup = new THREE.Group();
  wingsGroup.position.set(0, 0.1, -0.45);
  wingsGroup.visible = false;

  const wingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#55ffcc'),
    emissive: new THREE.Color('#00aa88'),
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.72,
    roughness: 0.2,
    side: THREE.DoubleSide
  });

  const leftWingPivot = new THREE.Group();
  leftWingPivot.position.set(-0.45, 0, 0);
  const wingShapeGeo = new THREE.ConeGeometry(0.35, 1.1, 16);
  wingShapeGeo.scale(1.0, 0.15, 0.45);
  const leftWing = new THREE.Mesh(wingShapeGeo, wingMat);
  leftWing.position.set(-0.4, 0.2, -0.2);
  leftWing.rotation.z = -0.7;
  leftWing.rotation.y = 0.4;
  leftWingPivot.add(leftWing);
  wingsGroup.add(leftWingPivot);

  const rightWingPivot = new THREE.Group();
  rightWingPivot.position.set(0.45, 0, 0);
  const rightWing = leftWing.clone();
  rightWing.position.set(0.4, 0.2, -0.2);
  rightWing.rotation.z = 0.7;
  rightWing.rotation.y = -0.4;
  rightWingPivot.add(rightWing);
  wingsGroup.add(rightWingPivot);

  accessoriesGroup.add(wingsGroup);
  accessoryMeshes['void_wings'] = wingsGroup;

  function equipAccessory(id) {
    if (accessoryMeshes[id]) {
      accessoryMeshes[id].visible = true;
      equippedAccessories.add(id);
      return true;
    }
    return false;
  }

  function unequipAccessory(id) {
    if (accessoryMeshes[id]) {
      accessoryMeshes[id].visible = false;
      equippedAccessories.delete(id);
      return true;
    }
    return false;
  }

  function toggleAccessory(id) {
    if (equippedAccessories.has(id)) {
      unequipAccessory(id);
      return false;
    } else {
      equipAccessory(id);
      return true;
    }
  }

  function isAccessoryEquipped(id) {
    return equippedAccessories.has(id);
  }

  // Proceduralny 3-częściowy Hologram Wspomnienia Pamięci (PBR + kompozyt geometryczny)
  const recallHaloGroup = new THREE.Group();
  recallHaloGroup.name = 'MemoryRecallResonanceHalo';
  recallHaloGroup.position.set(0, 0.22, 0.04);
  recallHaloGroup.visible = false;

  const haloOuterGeo = new THREE.TorusGeometry(1.18, 0.016, 12, 48);
  const haloOuterMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#22d3ee'),
    emissive: new THREE.Color('#0891b2'),
    emissiveIntensity: 0.72,
    metalness: 0.82,
    roughness: 0.18,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const haloOuterMesh = new THREE.Mesh(haloOuterGeo, haloOuterMat);
  haloOuterMesh.rotation.x = Math.PI * 0.44;
  recallHaloGroup.add(haloOuterMesh);

  const haloInnerGeo = new THREE.TorusGeometry(0.96, 0.012, 10, 40);
  const haloInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f59e0b'),
    emissive: new THREE.Color('#d97706'),
    emissiveIntensity: 0.55,
    metalness: 0.34,
    roughness: 0.56,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const haloInnerMesh = new THREE.Mesh(haloInnerGeo, haloInnerMat);
  haloInnerMesh.rotation.x = -Math.PI * 0.38;
  recallHaloGroup.add(haloInnerMesh);

  const haloNodeGeo = new THREE.OctahedronGeometry(0.055, 0);
  const haloNodeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#67e8f9'),
    emissive: new THREE.Color('#22d3ee'),
    emissiveIntensity: 0.85,
    metalness: 0.15,
    roughness: 0.12,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false
  });
  const haloNodes = [];
  for (let i = 0; i < 4; i++) {
    const node = new THREE.Mesh(haloNodeGeo, haloNodeMat);
    const angle = (i / 4) * Math.PI * 2;
    node.position.set(Math.cos(angle) * 1.18, Math.sin(angle) * 0.24, Math.sin(angle) * 1.18);
    recallHaloGroup.add(node);
    haloNodes.push(node);
  }
  root.add(recallHaloGroup);


  // Animation & physics state for creature motion (coupled to GPGPU fur inertia)
  const animState = {
    time: 0,
    baseScale: 1.0,
    baseX: 0.0,
    baseY: 0.0,
    baseZ: 0.0,
    blinkTimer: 0,
    nextBlink: 2.8,
    boopImpulse: 0,
    boopPhase: 0,
    prevPosition: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    angularVelocity: new THREE.Vector3(),
    targetLook: new THREE.Vector2(0, 0),
    currentLook: new THREE.Vector2(0, 0),

    // Neuromuscular smile parameters (ultra-smooth critically-damped spring dynamics)
    smileWidthBase: 1.50,       // 1.0 = base, 1.50 = warm wide empathetic (default), 2.2 = mega beaming
    smileJoyBase: 0.85,         // 0.0 to 1.0 empathy & warmth level
    smileLiveliness: 0.90,      // 0.0 to 1.0 organic micro-dynamics
    currentSmileWidth: 1.50,
    currentSmileJoy: 0.85,
    currentSmileOpen: 0.25,
    giggleImpulse: 0.0,
    gigglePhase: 0.0,
    pettingEnergy: 0.0,
    purrPhase: 0.0,
    speechViseme: 0.0,
    targetSpeechViseme: 0.0,

    // Acrobatics & Somersault Dynamics ("salta i akrobacje w universum")
    isSalto: false,
    saltoProgress: 1.0,
    saltoType: 'frontflip', // 'frontflip', 'backflip', 'corkscrew', 'starDance'
    saltoDuration: 1.0,

    // Autonomous bio-mechanical cognition engine & sleep dynamics
    isSleeping: false,
    sleepBlend: 0.0,            // 0.0 = fully awake, 1.0 = deep dream state
    cognitionTimer: 0.0,
    nextCognitionAction: 3.2,
    autonomousGazeTarget: new THREE.Vector2(0, 0),
    autonomousSmileBoost: 0.0,
    idleDuration: 0.0
  };

  // Spatial anchor position & viewer-facing orientation for AR plane placement
  const anchorPos = new THREE.Vector3(0, 0, 0);
  const targetAnchorPos = new THREE.Vector3(0, 0, 0);
  const startAnchorPos = new THREE.Vector3(0, 0, 0);
  let isPlaced = false;
  let isPlacing = false;
  let placeProgress = 1.0;
  let placeHopHeight = 0.0;
  let facingYaw = 0.0;
  let facingPitch = 0.0;
  let targetFacingYaw = 0.0;
  let targetFacingPitch = 0.0;
  let faceViewerHoldTimer = 0.0;

  // Acrobatic salto variables
  let isSalto = false;
  let saltoProgress = 1.0;
  let saltoDuration = 1.0;
  let saltoType = 'frontflip';
  let saltoApexFired = false;
  let saltoApexCallback = null;
  const saltoStarTarget = new THREE.Vector3(0, 0, 0);

  function triggerSalto(type = 'frontflip', starPos = null, onApex = null) {
    if (animState.isSleeping) {
      animState.isSleeping = false;
    }
    isSalto = true;
    saltoProgress = 0.0;
    saltoType = type;
    saltoApexFired = false;
    saltoApexCallback = onApex;
    saltoDuration = (type === 'starDance') ? 1.45 : (type === 'corkscrew' ? 1.15 : 0.95);
    animState.isSalto = true;
    animState.saltoProgress = 0.0;
    animState.saltoType = type;
    animState.saltoDuration = saltoDuration;

    if (starPos) {
      saltoStarTarget.copy(starPos);
    } else {
      saltoStarTarget.set(0.85, 0.45, 0.65);
    }

    // Energize creature's empathy and wide joyous smile
    animState.pettingEnergy = 1.0;
    animState.idleDuration = 0.0;
    return true;
  }


  function placeAt(targetWorldPos, normal, animate = true, cameraPos = null) {
    if (!targetWorldPos) return;
    isPlaced = true;
    const s = animState.baseScale;
    const targetCenterY = targetWorldPos.y + 0.94 * s;

    // Reset gaze offset so Mochi looks straight at the viewer instead of toward the tap edge
    animState.targetLook.set(0, 0);
    animState.currentLook.set(0, 0);
    faceViewerHoldTimer = 1.4;

    if (cameraPos) {
      const dx = cameraPos.x - targetWorldPos.x;
      const dy = cameraPos.y - targetCenterY;
      const dz = cameraPos.z - targetWorldPos.z;
      const horizDist = Math.max(0.001, Math.hypot(dx, dz));
      targetFacingYaw = Math.atan2(dx, dz);
      targetFacingPitch = -Math.atan2(dy, horizDist) * 0.72;
      if (!animate) {
        facingYaw = targetFacingYaw;
        facingPitch = targetFacingPitch;
      }
    }

    if (animate) {
      startAnchorPos.copy(anchorPos);
      targetAnchorPos.set(targetWorldPos.x, targetCenterY, targetWorldPos.z);
      placeProgress = 0.0;
      isPlacing = true;
      placeHopHeight = Math.min(0.65, Math.max(0.18, startAnchorPos.distanceTo(targetAnchorPos) * 0.22));
      animState.boopImpulse = 0.85;
      animState.boopPhase = 0.0;
      animState.giggleImpulse = 0.85;
      animState.gigglePhase = 0.0;
    } else {
      anchorPos.set(targetWorldPos.x, targetCenterY, targetWorldPos.z);
      targetAnchorPos.copy(anchorPos);
      isPlacing = false;
      placeProgress = 1.0;
    }
  }

  function resetPlacement(animate = true) {
    isPlaced = false;
    targetFacingYaw = 0.0;
    targetFacingPitch = 0.0;
    faceViewerHoldTimer = 0.0;
    animState.targetLook.set(0, 0);
    animState.currentLook.set(0, 0);
    const s = animState.baseScale;
    const ox = animState.baseX || 0.0;
    const oz = animState.baseZ || 0.0;
    const targetY = -0.94 + 0.94 * s;
    if (animate) {
      startAnchorPos.copy(anchorPos);
      targetAnchorPos.set(ox, targetY, oz);
      placeProgress = 0.0;
      isPlacing = true;
      placeHopHeight = Math.min(0.55, Math.max(0.18, startAnchorPos.distanceTo(targetAnchorPos) * 0.22));
      animState.boopImpulse = 0.85;
      animState.boopPhase = 0.0;
      animState.giggleImpulse = 0.85;
      animState.gigglePhase = 0.0;
    } else {
      anchorPos.set(ox, targetY, oz);
      targetAnchorPos.set(ox, targetY, oz);
      startAnchorPos.set(ox, targetY, oz);
      facingYaw = 0.0;
      facingPitch = 0.0;
      isPlacing = false;
      placeProgress = 1.0;
      animState.boopImpulse = 0.0;
      animState.boopPhase = 0.0;
      animState.giggleImpulse = 0.0;
      animState.gigglePhase = 0.0;
    }
  }

  function setEnvironmentScale(scale, offsetX = 0.0, offsetZ = 0.0) {
    const s = Number.isFinite(scale) && scale > 0 ? scale : 1.0;
    const ox = Number.isFinite(offsetX) ? offsetX : 0.0;
    const oz = Number.isFinite(offsetZ) ? offsetZ : 0.0;
    animState.baseScale = s;
    animState.baseX = ox;
    animState.baseY = -0.94 * (1.0 - s);
    animState.baseZ = oz;
    if (!isPlaced) {
      anchorPos.set(ox, -0.94 + 0.94 * s, oz);
      targetAnchorPos.copy(anchorPos);
      startAnchorPos.copy(anchorPos);
      facingYaw = 0.0;
      facingPitch = 0.0;
      targetFacingYaw = 0.0;
      targetFacingPitch = 0.0;
    }
  }

  function triggerBoop() {
    if (animState.isSleeping) {
      animState.isSleeping = false;
    }
    animState.boopImpulse = 1.0;
    animState.boopPhase = 0.0;
    animState.giggleImpulse = 1.0;
    animState.gigglePhase = 0.0;
    animState.idleDuration = 0.0;
  }

  function triggerPetting(intensity = 0.5) {
    const boost = Math.min(1.0, Math.max(0.1, intensity * 0.04));
    animState.pettingEnergy = Math.min(1.0, animState.pettingEnergy + boost);
  }

  function setSmileWidth(w) {
    const safeW = Math.max(1.0, Math.min(2.3, Number(w) || 1.50));
    animState.smileWidthBase = safeW;
  }

  function setSmileJoy(j) {
    const safeJ = Math.max(0.0, Math.min(1.0, Number(j) || 0.85));
    animState.smileJoyBase = safeJ;
  }

  function setSmileLiveliness(l) {
    const safeL = Math.max(0.0, Math.min(1.0, Number(l) || 0.90));
    animState.smileLiveliness = safeL;
  }

  // =========================================================================
  // AR 3D FACIAL EXPRESSION ANIMATION SETS (Triggered by Evolved Experiences)
  // Zero-GC procedural pose targets blended smoothly over Duchenne rig
  // =========================================================================
  const BASE_IRIS_COLOR = new THREE.Color('#3d285c');
  const BASE_BLUSH_COLOR = new THREE.Color('#ff5c93');
  const TARGET_IRIS_COLOR_TMP = new THREE.Color('#3d285c');
  const TARGET_BLUSH_COLOR_TMP = new THREE.Color('#ff5c93');
  const FACE_BASE_NOSE_POS = { x: 0, y: 0.072, z: 1.055 };

  const AR_FACE_SETS = {
    empatheticWarmth: {
      irisHex: '#6b2f8a',
      blushHex: '#ff6ba3',
      smileWidth: 1.72,
      smileJoy: 0.96,
      smileOpen: 0.30,
      eyeOpenLeft: 0.88,
      eyeOpenRight: 0.88,
      browYLeft: 0.024,
      browYRight: 0.024,
      browTiltLeft: 0.14,
      browTiltRight: -0.14,
      headPitch: 0.05,
      headRoll: 0.12,
      headYaw: 0.0
    },
    scholarlyCuriosity: {
      irisHex: '#18759c',
      blushHex: '#ff7aa8',
      smileWidth: 1.24,
      smileJoy: 0.72,
      smileOpen: 0.42,
      eyeOpenLeft: 1.16,
      eyeOpenRight: 1.12,
      browYLeft: 0.055,
      browYRight: -0.008,
      browTiltLeft: -0.18,
      browTiltRight: 0.06,
      headPitch: -0.06,
      headRoll: -0.18,
      headYaw: 0.08
    },
    playfulSpark: {
      irisHex: '#8234a8',
      blushHex: '#ff5290',
      smileWidth: 1.94,
      smileJoy: 1.0,
      smileOpen: 0.48,
      eyeOpenLeft: 1.08,
      eyeOpenRight: 0.95,
      browYLeft: 0.042,
      browYRight: 0.026,
      browTiltLeft: -0.12,
      browTiltRight: 0.14,
      headPitch: -0.04,
      headRoll: 0.15,
      headYaw: -0.06
    },
    proactiveAlert: {
      irisHex: '#1e64b0',
      blushHex: '#ff6699',
      smileWidth: 1.58,
      smileJoy: 0.90,
      smileOpen: 0.46,
      eyeOpenLeft: 1.18,
      eyeOpenRight: 1.18,
      browYLeft: 0.058,
      browYRight: 0.058,
      browTiltLeft: -0.14,
      browTiltRight: 0.14,
      headPitch: 0.11,
      headRoll: 0.04,
      headYaw: 0.0
    },
    conciseFocus: {
      irisHex: '#2f4578',
      blushHex: '#eb6593',
      smileWidth: 1.32,
      smileJoy: 0.70,
      smileOpen: 0.14,
      eyeOpenLeft: 0.94,
      eyeOpenRight: 0.94,
      browYLeft: -0.015,
      browYRight: -0.015,
      browTiltLeft: 0.12,
      browTiltRight: -0.12,
      headPitch: 0.02,
      headRoll: 0.0,
      headYaw: 0.0
    },
    sentinelVigilance: {
      irisHex: '#9c4c22',
      blushHex: '#d96484',
      smileWidth: 1.16,
      smileJoy: 0.44,
      smileOpen: 0.10,
      eyeOpenLeft: 0.72,
      eyeOpenRight: 0.72,
      browYLeft: -0.036,
      browYRight: -0.036,
      browTiltLeft: 0.28,
      browTiltRight: -0.28,
      headPitch: 0.07,
      headRoll: 0.0,
      headYaw: 0.0
    },
    activeRecallMemory: {
      irisHex: '#0ea5e9',
      blushHex: '#f472b6',
      smileWidth: 1.76,
      smileJoy: 0.94,
      smileOpen: 0.36,
      eyeOpenLeft: 1.06,
      eyeOpenRight: 1.06,
      browYLeft: 0.048,
      browYRight: 0.034,
      browTiltLeft: -0.14,
      browTiltRight: 0.09,
      headPitch: -0.05,
      headRoll: 0.14,
      headYaw: -0.06
    }
  };

  const arExprState = {
    activeSetId: null,
    blend: 0.0,
    phase: 0.0,
    ttl: 0.0,
    duration: 4.8,
    intensity: 1.0,
    forceInNonAR: false,
    animationSet: [],
    currentBrowYLeft: 0.0,
    currentBrowYRight: 0.0,
    currentBrowTiltLeft: 0.0,
    currentBrowTiltRight: 0.0,
    currentEyeOpenLeft: 1.0,
    currentEyeOpenRight: 1.0,
    currentHeadPitch: 0.0,
    currentHeadYaw: 0.0,
    currentHeadRoll: 0.0,
    currentNoseOffsetX: 0.0,
    currentNoseOffsetY: 0.0,
    currentFaceYaw: 0.0,
    recallHaloBlend: 0.0
  };

  function triggerARFacialExpressionSet(setId, options = {}) {
    const cfg = AR_FACE_SETS[setId] || AR_FACE_SETS.empatheticWarmth;
    const resolvedId = AR_FACE_SETS[setId] ? setId : 'empatheticWarmth';
    arExprState.activeSetId = resolvedId;
    arExprState.phase = 0.0;
    arExprState.duration = Math.max(2.0, Math.min(10.0, Number(options.duration) || 4.8));
    arExprState.ttl = arExprState.duration;
    arExprState.intensity = Math.max(0.4, Math.min(1.3, Number(options.intensity) || 1.0));
    arExprState.forceInNonAR = Boolean(options.forceInNonAR);
    arExprState.animationSet = Array.isArray(options.animationSet) ? [...options.animationSet] : [];

    // Also orient smile baseline softly toward the expression while burst is active
    animState.smileWidthBase = THREE.MathUtils.lerp(animState.smileWidthBase, cfg.smileWidth, 0.55);
    animState.smileJoyBase = THREE.MathUtils.lerp(animState.smileJoyBase, cfg.smileJoy, 0.55);
    if (resolvedId === 'playfulSpark' && !isSalto) {
      animState.giggleImpulse = Math.max(animState.giggleImpulse, 0.55);
      animState.gigglePhase = 0.0;
    }
    return {
      activeSetId: arExprState.activeSetId,
      intensity: arExprState.intensity,
      duration: arExprState.duration
    };
  }

  function clearARFacialExpression() {
    arExprState.activeSetId = null;
    arExprState.ttl = 0.0;
    arExprState.forceInNonAR = false;
  }

  function getARFacialExpressionState() {
    return {
      activeSetId: arExprState.activeSetId,
      blend: parseFloat(arExprState.blend.toFixed(3)),
      ttl: parseFloat(arExprState.ttl.toFixed(2)),
      intensity: arExprState.intensity,
      forceInNonAR: arExprState.forceInNonAR,
      animationSet: [...arExprState.animationSet]
    };
  }

  function setExpressionPreset(presetId) {
    switch (presetId) {
      case 'beamingJoy':
        animState.smileWidthBase = 1.85;
        animState.smileJoyBase = 1.0;
        animState.smileLiveliness = 1.0;
        animState.giggleImpulse = 0.75;
        animState.gigglePhase = 0.0;
        break;
      case 'empathetic':
        animState.smileWidthBase = 1.48;
        animState.smileJoyBase = 0.88;
        animState.smileLiveliness = 0.92;
        break;
      case 'sweetPurr':
        animState.smileWidthBase = 1.60;
        animState.smileJoyBase = 0.95;
        animState.smileLiveliness = 0.95;
        animState.pettingEnergy = 0.95;
        break;
      case 'playful':
        animState.smileWidthBase = 1.70;
        animState.smileJoyBase = 0.92;
        animState.smileLiveliness = 1.0;
        triggerBoop();
        break;
      case 'cozyResting':
      default:
        animState.smileWidthBase = 1.30;
        animState.smileJoyBase = 0.65;
        animState.smileLiveliness = 0.70;
        break;
    }
  }

  function update(dt, pointerNDC, cameraPos = null, isARMode = false, isPointerOverCreature = false) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.033);
    animState.time += safeDt;

    if (faceViewerHoldTimer > 0) {
      faceViewerHoldTimer = Math.max(0, faceViewerHoldTimer - safeDt);
    }

    // Petting energy accumulation and gentle natural decay
    if (isPointerOverCreature) {
      animState.pettingEnergy = Math.min(1.0, animState.pettingEnergy + safeDt * 3.2);
    } else {
      animState.pettingEnergy *= Math.exp(-safeDt * 1.6);
      if (animState.pettingEnergy < 0.001) animState.pettingEnergy = 0;
    }

    // High-frequency purr micro-tremor when being stroked / petted
    let purrMicroTremor = 0.0;
    if (animState.pettingEnergy > 0.01) {
      animState.purrPhase += safeDt * 26.0;
      purrMicroTremor = Math.sin(animState.purrPhase) * animState.pettingEnergy * 0.018 * animState.smileLiveliness;
    }

    // Boop giggle spring physics
    let giggleBounce = 0.0;
    if (animState.giggleImpulse > 0.001) {
      animState.gigglePhase += safeDt * 16.0;
      animState.giggleImpulse *= Math.exp(-safeDt * 4.2);
      giggleBounce = Math.sin(animState.gigglePhase) * animState.giggleImpulse;
    } else {
      animState.giggleImpulse = 0.0;
    }

    // Smooth transition into/out of deep dream sleep state
    const targetSleep = animState.isSleeping ? 1.0 : 0.0;
    animState.sleepBlend = THREE.MathUtils.damp(animState.sleepBlend, targetSleep, 2.8, safeDt);

    // Track user interaction vs idle
    if ((pointerNDC && (Math.abs(pointerNDC.x) > 0.015 || Math.abs(pointerNDC.y) > 0.015)) || isPointerOverCreature) {
      animState.idleDuration = 0.0;
    } else {
      animState.idleDuration += safeDt;
    }

    // Autonomous spontaneous cognition (looking around at multiverse cosmos, curious eye dart, smile bloom, occasional joyful salto)
    if (animState.sleepBlend < 0.15 && animState.idleDuration > 1.2 && !isSalto) {
      animState.cognitionTimer += safeDt;
      if (animState.cognitionTimer > animState.nextCognitionAction) {
        animState.cognitionTimer = 0.0;
        animState.nextCognitionAction = 3.2 + Math.random() * 4.2;
        // 25% chance to perform an autonomous joyful salto when in curious idle state!
        if (Math.random() < 0.25) {
          const types = ['frontflip', 'backflip', 'corkscrew', 'starDance'];
          const chosen = types[Math.floor(Math.random() * types.length)];
          triggerSalto(chosen);
        } else {
          const angle = Math.random() * Math.PI * 2.0;
          const r = 0.15 + Math.random() * 0.25;
          animState.autonomousGazeTarget.set(Math.cos(angle) * r, Math.sin(angle) * r * 0.6);
          animState.autonomousSmileBoost = Math.random() > 0.4 ? 0.15 + Math.random() * 0.2 : 0.0;
        }
      }
    } else {
      animState.autonomousSmileBoost *= Math.exp(-safeDt * 2.0);
    }

    // Smooth eye/head tracking toward pointer, autonomous gaze, or restful sleep
    if (animState.sleepBlend > 0.1) {
      // In sleep mode, head and gaze relax gently downward into cozy dream state
      animState.targetLook.set(0, -0.16 * animState.sleepBlend);
    } else if (pointerNDC && (animState.idleDuration < 1.2 || isPointerOverCreature) && faceViewerHoldTimer <= 0) {
      animState.targetLook.set(pointerNDC.x * 0.35, pointerNDC.y * 0.25);
    } else if (animState.idleDuration >= 1.2 && faceViewerHoldTimer <= 0) {
      animState.targetLook.copy(animState.autonomousGazeTarget);
    } else if (faceViewerHoldTimer > 0) {
      animState.targetLook.set(0, 0);
    }
    animState.currentLook.lerp(animState.targetLook, Math.min(1.0, safeDt * (animState.sleepBlend > 0.1 ? 3.0 : 8.5)));

    // Breathing & happy idle bobbing + boop jump impulse
    if (animState.boopImpulse > 0.001) {
      animState.boopPhase += safeDt * 14.0;
      animState.boopImpulse *= Math.exp(-safeDt * 3.6);
    } else {
      animState.boopImpulse = 0.0;
    }

    // Parabolic placement leap towards target anchor plane
    let hop = 0.0;
    if (isPlacing) {
      placeProgress += safeDt * 3.4;
      if (placeProgress >= 1.0) {
        placeProgress = 1.0;
        isPlacing = false;
        anchorPos.copy(targetAnchorPos);
        triggerBoop(); // Playful squash & fur recoil on landing
      } else {
        const p = placeProgress;
        anchorPos.lerpVectors(startAnchorPos, targetAnchorPos, p);
        hop = Math.sin(p * Math.PI) * placeHopHeight;
      }
    }

    // Acrobatics & Somersault Calculations ("Salta i Akrobacje")
    let saltoHopY = 0.0;
    let saltoRotX = 0.0;
    let saltoRotY = 0.0;
    let saltoRotZ = 0.0;
    let saltoSquash = 1.0;
    let saltoOffsetX = 0.0;
    let saltoOffsetZ = 0.0;

    if (isSalto) {
      saltoProgress += safeDt / saltoDuration;
      animState.saltoProgress = saltoProgress;
      const p = Math.min(1.0, saltoProgress);

      if (p >= 0.48 && !saltoApexFired) {
        saltoApexFired = true;
        if (typeof saltoApexCallback === 'function') {
          saltoApexCallback();
        }
      }

      if (p >= 1.0) {
        isSalto = false;
        animState.isSalto = false;
        saltoProgress = 1.0;
        triggerBoop(); // Playful landing bounce & squish!
      } else {
        // 3-Phase Animation: Wind-up (0-0.12), Mid-Air Flip & Flight (0.12-0.88), Landing (0.88-1.0)
        if (p < 0.12) {
          // Wind-up crouch
          const t = p / 0.12;
          saltoSquash = 1.0 - Math.sin(t * Math.PI * 0.5) * 0.22;
          saltoHopY = -0.06 * Math.sin(t * Math.PI * 0.5) * animState.baseScale;
        } else if (p < 0.88) {
          // Airborne flight & 360 flip
          const t = (p - 0.12) / 0.76; // 0 to 1
          const flightSine = Math.sin(t * Math.PI);
          const flightHeight = (saltoType === 'starDance') ? 1.95 : 1.45;
          saltoHopY = flightSine * flightHeight * animState.baseScale;
          saltoSquash = 1.0 + flightSine * 0.26; // stretch in air

          // Smooth cubic Hermite curve for rotational velocity
          const smoothT = t * t * (3.0 - 2.0 * t);

          if (saltoType === 'frontflip') {
            saltoRotX = -Math.PI * 2.0 * smoothT;
          } else if (saltoType === 'backflip') {
            saltoRotX = Math.PI * 2.0 * smoothT;
          } else if (saltoType === 'corkscrew') {
            saltoRotZ = Math.PI * 2.0 * smoothT;
            saltoRotY = Math.sin(smoothT * Math.PI) * 0.85;
            saltoRotX = -Math.sin(smoothT * Math.PI) * 0.55;
          } else if (saltoType === 'starDance') {
            // Leaps towards the orbiting star companion and spirals around in zero-G
            saltoRotX = -Math.PI * 2.0 * smoothT;
            saltoRotY = Math.PI * 2.0 * smoothT;
            saltoRotZ = Math.sin(smoothT * Math.PI * 2.0) * 0.52;
            saltoOffsetX = Math.sin(smoothT * Math.PI) * (saltoStarTarget.x ? saltoStarTarget.x * 0.65 : 0.75);
            saltoOffsetZ = Math.sin(smoothT * Math.PI) * (saltoStarTarget.z ? saltoStarTarget.z * 0.65 : -0.55);
          }
        } else {
          // Landing compression
          const t = (p - 0.88) / 0.12;
          saltoSquash = 1.0 - Math.sin((1.0 - t) * Math.PI * 0.5) * 0.24;
          saltoHopY = 0.0;
        }
      }
    }

    // When placed in AR mode, keep Mochi's front face oriented directly towards the viewer (camera)
    if ((isPlaced || isARMode) && cameraPos) {
      const dx = cameraPos.x - anchorPos.x;
      const dy = cameraPos.y - anchorPos.y;
      const dz = cameraPos.z - anchorPos.z;
      const horizDist = Math.max(0.001, Math.hypot(dx, dz));
      targetFacingYaw = Math.atan2(dx, dz);
      targetFacingPitch = -Math.atan2(dy, horizDist) * 0.72;
    } else if (!isPlaced) {
      targetFacingYaw = 0.0;
      targetFacingPitch = 0.0;
    }

    const yawDiff = Math.atan2(Math.sin(targetFacingYaw - facingYaw), Math.cos(targetFacingYaw - facingYaw));
    facingYaw += yawDiff * Math.min(1.0, safeDt * 12.0);
    facingPitch += (targetFacingPitch - facingPitch) * Math.min(1.0, safeDt * 12.0);

    const s = animState.baseScale;
    const breathFreq = THREE.MathUtils.lerp(2.3, 1.15, animState.sleepBlend);
    const breathAmp = THREE.MathUtils.lerp(0.035, 0.052, animState.sleepBlend);
    const breath = Math.sin(animState.time * breathFreq) * breathAmp;
    const bodyLookScale = (isPlaced || isARMode) ? (faceViewerHoldTimer > 0 ? 0.0 : 0.06) : 1.0;
    const swayX = (Math.sin(animState.time * 1.35) * 0.06 * (1.0 - animState.sleepBlend * 0.6) + animState.currentLook.x * 0.15 * bodyLookScale) * s;
    const jumpY =
      (breath * 1.25 +
        Math.abs(Math.sin(animState.boopPhase)) * animState.boopImpulse * 0.32 +
        purrMicroTremor * 0.6) *
        s;

    const squash =
      (1.0 +
      breath +
      Math.cos(animState.boopPhase * 2.0) * animState.boopImpulse * 0.14 +
      purrMicroTremor * 0.4) * saltoSquash;

    const prevX = root.position.x;
    const prevY = root.position.y;
    const prevZ = root.position.z;
    const prevRotX = root.rotation.x;
    const prevRotZ = root.rotation.z;
    const prevRotY = root.rotation.y;

    // Evaluate active AR 3D Facial Expression Animation Set (if in AR mode or forced preview)
    const arAnimActive = Boolean(arExprState.activeSetId && arExprState.ttl > 0 && (isARMode || isPlaced || arExprState.forceInNonAR));
    if (arAnimActive) {
      arExprState.phase += safeDt;
      arExprState.ttl = Math.max(0, arExprState.ttl - safeDt);
      if (arExprState.ttl <= 0) {
        arExprState.forceInNonAR = false;
      }
    }
    const targetArBlend = arAnimActive ? Math.min(1.15, arExprState.intensity) : 0.0;
    arExprState.blend = THREE.MathUtils.damp(arExprState.blend, targetArBlend, 7.5, safeDt);

    const activeSetCfg = (arExprState.activeSetId && AR_FACE_SETS[arExprState.activeSetId]) || AR_FACE_SETS.empatheticWarmth;
    const arP = arExprState.phase;
    const arB = arExprState.blend;

    let arTargetBrowYLeft = 0.0;
    let arTargetBrowYRight = 0.0;
    let arTargetBrowTiltLeft = 0.0;
    let arTargetBrowTiltRight = 0.0;
    let arTargetEyeOpenLeft = 1.0;
    let arTargetEyeOpenRight = 1.0;
    let arTargetHeadPitch = 0.0;
    let arTargetHeadYaw = 0.0;
    let arTargetHeadRoll = 0.0;
    let arTargetNoseX = 0.0;
    let arTargetNoseY = 0.0;
    let arTargetFaceYaw = 0.0;
    let arTargetSmileWBoost = 0.0;
    let arTargetSmileJoyBoost = 0.0;
    let arTargetOpenBoost = 0.0;

    if (arB > 0.005) {
      arTargetBrowYLeft = activeSetCfg.browYLeft * arB;
      arTargetBrowYRight = activeSetCfg.browYRight * arB;
      arTargetBrowTiltLeft = activeSetCfg.browTiltLeft * arB;
      arTargetBrowTiltRight = activeSetCfg.browTiltRight * arB;
      arTargetEyeOpenLeft = THREE.MathUtils.lerp(1.0, activeSetCfg.eyeOpenLeft, Math.min(1.0, arB));
      arTargetEyeOpenRight = THREE.MathUtils.lerp(1.0, activeSetCfg.eyeOpenRight, Math.min(1.0, arB));
      arTargetHeadPitch = activeSetCfg.headPitch * arB;
      arTargetHeadRoll = activeSetCfg.headRoll * arB;
      arTargetHeadYaw = activeSetCfg.headYaw * arB;

      // Specific 3D animation set choreography curves
      if (arExprState.activeSetId === 'empatheticWarmth') {
        const nodWave = Math.sin(arP * 2.4) * 0.075 * arB;
        arTargetHeadPitch += nodWave;
        arTargetHeadRoll += Math.sin(arP * 1.4) * 0.05 * arB;
        // Double loving blink pulse at ~0.8s & ~1.15s
        const pulseA = Math.exp(-Math.pow((arP % 2.8) - 0.7, 2) * 52.0);
        const pulseB = Math.exp(-Math.pow((arP % 2.8) - 1.05, 2) * 52.0);
        const doubleBlink = 1.0 - 0.72 * Math.max(pulseA, pulseB);
        arTargetEyeOpenLeft *= doubleBlink;
        arTargetEyeOpenRight *= doubleBlink;
        arTargetSmileJoyBoost = 0.14 * arB;
      } else if (arExprState.activeSetId === 'scholarlyCuriosity') {
        const scanSweep = Math.sin(arP * 3.1) * 0.16 * arB;
        arTargetFaceYaw = scanSweep * 0.55;
        arTargetHeadYaw += scanSweep;
        arTargetBrowYLeft += Math.sin(arP * 4.2) * 0.012 * arB;
        arTargetOpenBoost = 0.16 * arB;
      } else if (arExprState.activeSetId === 'playfulSpark') {
        // Cheeky right-eye wink pulse around t=0.45..1.15 and repeating every 2.4s
        const winkCycle = arP % 2.4;
        const winkAmount = winkCycle > 0.35 && winkCycle < 0.95
          ? Math.sin(((winkCycle - 0.35) / 0.60) * Math.PI)
          : 0.0;
        arTargetEyeOpenRight *= (1.0 - 0.86 * winkAmount);
        arTargetNoseX = Math.sin(arP * 14.0) * 0.014 * arB;
        arTargetNoseY = Math.abs(Math.cos(arP * 9.0)) * 0.010 * arB;
        arTargetSmileWBoost = 0.18 * arB;
        arTargetSmileJoyBoost = 0.16 * arB;
      } else if (arExprState.activeSetId === 'proactiveAlert') {
        const browPulse = Math.abs(Math.sin(arP * 3.6)) * 0.022 * arB;
        arTargetBrowYLeft += browPulse;
        arTargetBrowYRight += browPulse;
        arTargetOpenBoost = (0.12 + 0.08 * Math.sin(arP * 4.5)) * arB;
      } else if (arExprState.activeSetId === 'conciseFocus') {
        // Crisp single affirmative micro-nod
        const crispNod = Math.sin(arP * 5.2) * Math.exp(-arP * 1.1) * 0.14 * arB;
        arTargetHeadPitch += crispNod;
      } else if (arExprState.activeSetId === 'sentinelVigilance') {
        // Protective biometric left-right scan sweep
        const guardSweep = Math.sin(arP * 2.2) * 0.22 * arB;
        arTargetFaceYaw = guardSweep * 0.65;
        arTargetHeadYaw += guardSweep;
      } else if (arExprState.activeSetId === 'activeRecallMemory') {
        // Wspomnienie nabytych pojęć i zmian: falujący skłon refleksji, miękkie kiwnięcia i ożywione spojrzenie
        const recallNod = Math.sin(arP * 2.6) * 0.09 * arB;
        const recallTilt = Math.cos(arP * 1.5) * 0.08 * arB;
        arTargetHeadPitch += recallNod;
        arTargetHeadRoll += recallTilt;
        arTargetFaceYaw = Math.sin(arP * 1.9) * 0.12 * arB;
        arTargetBrowYLeft += Math.sin(arP * 3.1) * 0.015 * arB;
        arTargetBrowYRight += Math.cos(arP * 2.7) * 0.010 * arB;
        arTargetSmileWBoost = 0.14 * arB;
        arTargetSmileJoyBoost = 0.12 * arB;
        arTargetOpenBoost = (0.12 + 0.08 * Math.abs(Math.sin(arP * 3.4))) * arB;
      }
    }

    arExprState.currentBrowYLeft = THREE.MathUtils.damp(arExprState.currentBrowYLeft, arTargetBrowYLeft, 12.0, safeDt);
    arExprState.currentBrowYRight = THREE.MathUtils.damp(arExprState.currentBrowYRight, arTargetBrowYRight, 12.0, safeDt);
    arExprState.currentBrowTiltLeft = THREE.MathUtils.damp(arExprState.currentBrowTiltLeft, arTargetBrowTiltLeft, 12.0, safeDt);
    arExprState.currentBrowTiltRight = THREE.MathUtils.damp(arExprState.currentBrowTiltRight, arTargetBrowTiltRight, 12.0, safeDt);
    arExprState.currentEyeOpenLeft = THREE.MathUtils.damp(arExprState.currentEyeOpenLeft, arTargetEyeOpenLeft, 18.0, safeDt);
    arExprState.currentEyeOpenRight = THREE.MathUtils.damp(arExprState.currentEyeOpenRight, arTargetEyeOpenRight, 18.0, safeDt);
    arExprState.currentHeadPitch = THREE.MathUtils.damp(arExprState.currentHeadPitch, arTargetHeadPitch, 8.5, safeDt);
    arExprState.currentHeadYaw = THREE.MathUtils.damp(arExprState.currentHeadYaw, arTargetHeadYaw, 8.5, safeDt);
    arExprState.currentHeadRoll = THREE.MathUtils.damp(arExprState.currentHeadRoll, arTargetHeadRoll, 8.5, safeDt);
    arExprState.currentNoseOffsetX = THREE.MathUtils.damp(arExprState.currentNoseOffsetX, arTargetNoseX, 16.0, safeDt);
    arExprState.currentNoseOffsetY = THREE.MathUtils.damp(arExprState.currentNoseOffsetY, arTargetNoseY, 16.0, safeDt);
    arExprState.currentFaceYaw = THREE.MathUtils.damp(arExprState.currentFaceYaw, arTargetFaceYaw, 10.0, safeDt);

    if (arB > 0.005) {
      TARGET_IRIS_COLOR_TMP.set(activeSetCfg.irisHex);
      irisMaterial.color.copy(BASE_IRIS_COLOR).lerp(TARGET_IRIS_COLOR_TMP, Math.min(1.0, arB));
      TARGET_BLUSH_COLOR_TMP.set(activeSetCfg.blushHex);
      blushMat.color.copy(BASE_BLUSH_COLOR).lerp(TARGET_BLUSH_COLOR_TMP, Math.min(1.0, arB));
    } else {
      irisMaterial.color.lerp(BASE_IRIS_COLOR, Math.min(1.0, safeDt * 6.0));
      blushMat.color.lerp(BASE_BLUSH_COLOR, Math.min(1.0, safeDt * 6.0));
    }

    root.position.set(
      anchorPos.x + swayX + saltoOffsetX,
      anchorPos.y + jumpY + hop + saltoHopY,
      anchorPos.z + saltoOffsetZ
    );
    root.scale.set((1.0 / Math.sqrt(squash)) * s, squash * s, (1.0 / Math.sqrt(squash)) * s);
    root.rotation.y = facingYaw + arExprState.currentHeadYaw + saltoRotY + animState.currentLook.x * 0.38 * bodyLookScale + Math.sin(animState.time * 0.9) * (isPlaced ? 0.03 : 0.08) * (1.0 - animState.sleepBlend * 0.7);
    root.rotation.x = facingPitch + arExprState.currentHeadPitch + saltoRotX - animState.currentLook.y * 0.22 * bodyLookScale + Math.cos(animState.time * 1.8) * (isPlaced ? 0.02 : 0.04) * (1.0 - animState.sleepBlend * 0.7);
    root.rotation.z = -(swayX / s) * 0.35 + arExprState.currentHeadRoll + saltoRotZ + Math.sin(animState.boopPhase) * animState.boopImpulse * 0.18;

    faceGroup.rotation.y = arExprState.currentFaceYaw;
    nose.position.set(
      FACE_BASE_NOSE_POS.x + arExprState.currentNoseOffsetX,
      FACE_BASE_NOSE_POS.y + arExprState.currentNoseOffsetY,
      FACE_BASE_NOSE_POS.z
    );

    // Compute instantaneous creature velocity & angular velocity for GPGPU fur inertia
    animState.velocity.set(
      (root.position.x - prevX) / (safeDt * s),
      (root.position.y - prevY) / (safeDt * s),
      (root.position.z - prevZ) / (safeDt * s)
    );
    animState.angularVelocity.set(
      (root.rotation.x - prevRotX) / safeDt,
      (root.rotation.y - prevRotY) / safeDt,
      (root.rotation.z - prevRotZ) / safeDt
    );


    // =========================================================================
    // NEUROMUSCULAR SMILE & EXPRESSION SMOOTHING (Zero-GC Hermite Damping)
    // Runs at maximum fluidity ("płynne jak skurczybyk, nadmaks płynne")
    // =========================================================================
    const desiredWidth =
      (animState.smileWidthBase + arTargetSmileWBoost) *
      (1.0 + animState.pettingEnergy * 0.18 + Math.abs(giggleBounce) * 0.28);

    const desiredJoy = Math.min(
      1.0,
      (animState.smileJoyBase + animState.autonomousSmileBoost + arTargetSmileJoyBoost) * (1.0 - animState.sleepBlend * 0.3) +
        animState.pettingEnergy * 0.25 +
        Math.abs(giggleBounce) * 0.35
    );

    const desiredOpen = Math.min(
      1.0,
      (0.14 +
        arTargetOpenBoost +
        desiredJoy * 0.32 +
        Math.abs(giggleBounce) * 0.62 +
        animState.pettingEnergy * 0.38) *
        (1.0 - animState.sleepBlend * 0.88)
    );

    // Critically-damped interpolation (snappy yet buttery smooth)
    const smoothRate = 16.0;
    animState.currentSmileWidth = THREE.MathUtils.damp(
      animState.currentSmileWidth,
      desiredWidth,
      smoothRate,
      safeDt
    );
    animState.currentSmileJoy = THREE.MathUtils.damp(
      animState.currentSmileJoy,
      desiredJoy,
      smoothRate * 0.85,
      safeDt
    );
    animState.currentSmileOpen = THREE.MathUtils.damp(
      animState.currentSmileOpen,
      desiredOpen,
      smoothRate * 1.25,
      safeDt
    );
    animState.speechViseme = THREE.MathUtils.damp(
      animState.speechViseme,
      animState.targetSpeechViseme,
      18.0,
      safeDt
    );

    const curW = animState.currentSmileWidth;
    const curJoy = animState.currentSmileJoy;
    const curOpen = Math.min(1.25, animState.currentSmileOpen + animState.speechViseme * 0.95);

    // Living organic micro-pulsations (breath sync + sympathetic smile micro-tremor)
    const breathMicroSmile = Math.sin(animState.time * 2.3) * 0.025 * animState.smileLiveliness;
    const cornerLift = curJoy * 0.016 + breathMicroSmile + purrMicroTremor * 0.3 + giggleBounce * 0.008;

    // 1. Scale and position the overall smile rig
    smileGroup.scale.set(curW, 1.0 + curJoy * 0.15, 1.0);
    smileGroup.position.y = 0.024 + cornerLift * 0.3;

    // 2. Uplifted smiling lip wings and corners
    for (const item of lipWings) {
      item.wing.position.x = item.side * (0.062 * curW * 0.94);
      item.wing.position.y = 0.006 + cornerLift;
      item.wing.rotation.z = -item.side * (0.08 + curJoy * 0.08);
    }

    for (const d of dimpleMeshes) {
      d.dimple.position.x = d.side * (0.138 * curW * 0.94);
      d.dimple.position.y = 0.024 + cornerLift * 1.4;
      d.dimple.scale.setScalar(1.0 + curJoy * 0.28);
    }

    // 3. Inner mouth cavity opening (reveals deep warm wine cavity as smile blooms)
    mouthCavity.scale.set(
      1.15 * curW * 0.92,
      Math.max(0.04, curOpen * 0.72 + giggleBounce * 0.18),
      0.35
    );
    mouthCavity.position.y = -0.010 - curOpen * 0.014;

    // 4. Soft pink tongue bobs happily inside open mouth
    tongueMesh.scale.set(
      1.05 * curW * 0.82,
      Math.max(0.05, curOpen * 0.58 + purrMicroTremor * 0.2),
      0.45
    );
    tongueMesh.position.y = -0.024 - curOpen * 0.008 + Math.sin(animState.time * 3.4) * 0.0025 + giggleBounce * 0.006;

    // 5. Lower lip under-arch expands with open smile
    lowerLip.scale.set(curW * 0.90, Math.max(0.2, curOpen * 1.1), 1.0);
    lowerLip.position.y = -0.030 - curOpen * 0.022;

    // 6. Duchenne Cheek Blush: rosy cheeks lift upwards and warm with genuine smile empathy
    for (const b of blushes) {
      b.mesh.position.y = b.basePos.y + curJoy * 0.024 + purrMicroTremor * 0.5;
      b.mesh.scale.set(
        1.4 + curJoy * 0.32 + animState.pettingEnergy * 0.2,
        0.75 + curJoy * 0.22,
        0.35
      );
    }
    blushMat.opacity = Math.min(0.92, 0.52 + curJoy * 0.26 + animState.pettingEnergy * 0.18);

    // 7. Blinking, Sleep Eye Closure, and Duchenne Happy Eye Squint (eyes smile along with the mouth)
    animState.blinkTimer += safeDt;
    let blinkScaleY = 1.0;
    if (animState.blinkTimer > animState.nextBlink) {
      const blinkProgress = (animState.blinkTimer - animState.nextBlink) / 0.16;
      if (blinkProgress < 1.0) {
        blinkScaleY = Math.max(0.08, Math.abs(Math.cos(blinkProgress * Math.PI)));
      } else {
        animState.blinkTimer = 0;
        animState.nextBlink = 2.4 + Math.random() * 2.5;
      }
    }
    if (animState.boopImpulse > 0.25) {
      blinkScaleY = Math.min(blinkScaleY, 0.18);
    }

    // Peaceful sleep eye closure (softly drops to a cute sleeping lash slit)
    const sleepEyeClose = THREE.MathUtils.lerp(1.0, 0.04, animState.sleepBlend);
    blinkScaleY = Math.min(blinkScaleY, sleepEyeClose);

    // Duchenne crescent squint: eyes softly squint with happiness when smiling or purring
    const duchenneSquint = Math.max(
      0.15,
      1.0 - curJoy * 0.24 - animState.pettingEnergy * 0.38
    );

    for (const eye of eyes) {
      const sideOpen = eye.side < 0 ? arExprState.currentEyeOpenLeft : arExprState.currentEyeOpenRight;
      eye.pivot.scale.y = Math.max(0.06, blinkScaleY * duchenneSquint * sideOpen);
      eye.pivot.rotation.z = -eye.side * (curJoy * 0.06);
      eye.catchlightMain.scale.setScalar((1.0 + curJoy * 0.24 + arB * 0.12) * (1.0 - animState.sleepBlend * 0.8));
      eye.catchlightMain.position.x = -eye.side * 0.042 + animState.currentLook.x * 0.028 + arExprState.currentFaceYaw * 0.12;
      eye.catchlightMain.position.y = 0.052 + animState.currentLook.y * 0.025;
    }

    // 7b. Dynamic 3D Brow Arches synced to AR Facial Expression & Joy
    for (const b of brows) {
      const browY = b.side < 0 ? arExprState.currentBrowYLeft : arExprState.currentBrowYRight;
      const browTilt = b.side < 0 ? arExprState.currentBrowTiltLeft : arExprState.currentBrowTiltRight;
      b.mesh.position.y = b.basePos.y + browY + curJoy * 0.012 - animState.sleepBlend * 0.02;
      b.mesh.rotation.z = b.baseRotZ + browTilt;
    }

    // 8. 3D Store Accessories Micro-Animations
    if (equippedAccessories.has('plasma_crown') && crownGroup.visible) {
      crownGroup.position.y = 1.12 + Math.sin(animState.time * 2.8) * 0.025;
      crownGroup.rotation.y = animState.time * 0.45;
      crownGroup.rotation.z = Math.sin(animState.time * 1.8) * 0.05;
    }

    if (equippedAccessories.has('star_amulet') && amuletGroup.visible) {
      crystalMesh.rotation.y = animState.time * 1.2;
      crystalMesh.rotation.x = Math.sin(animState.time * 0.9) * 0.3;
      ringMesh.rotation.z = -animState.time * 0.8;
      ringMesh.rotation.x = animState.time * 0.6;
      amuletGroup.position.y = -0.32 + Math.sin(animState.time * 2.2) * 0.015;
    }

    if (equippedAccessories.has('cyber_visor') && visorGroup.visible) {
      scanline.position.y = Math.sin(animState.time * 4.5) * 0.05;
    }

    if (equippedAccessories.has('void_wings') && wingsGroup.visible) {
      const wingSpeed = isSalto ? 16.0 : 3.5;
      const wingAmp = isSalto ? 0.45 : 0.18;
      const flutter = Math.sin(animState.time * wingSpeed) * wingAmp;
      leftWingPivot.rotation.y = flutter;
      rightWingPivot.rotation.y = -flutter;
    }

    // 9. Proceduralny Hologram Wspomnienia Pamięci (smooth damp zero-GC)
    const targetRecallHalo = (arExprState.activeSetId === 'activeRecallMemory' && arAnimActive) ? 1.0 : 0.0;
    arExprState.recallHaloBlend = THREE.MathUtils.damp(arExprState.recallHaloBlend, targetRecallHalo, 6.2, safeDt);
    const rhb = arExprState.recallHaloBlend;
    if (rhb > 0.008) {
      recallHaloGroup.visible = true;
      const sScale = 0.84 + rhb * 0.18;
      recallHaloGroup.scale.setScalar(sScale);
      recallHaloGroup.rotation.y = animState.time * 0.55;
      haloOuterMesh.rotation.z = animState.time * 0.72;
      haloInnerMesh.rotation.z = -animState.time * 0.96;
      haloOuterMat.opacity = 0.62 * rhb;
      haloInnerMat.opacity = 0.54 * rhb;
      haloNodeMat.opacity = 0.88 * rhb;
      for (let i = 0; i < haloNodes.length; i++) {
        const ang = animState.time * 1.15 + (i / haloNodes.length) * Math.PI * 2;
        const n = haloNodes[i];
        n.position.set(Math.cos(ang) * 1.18, Math.sin(ang * 2.0) * 0.18, Math.sin(ang) * 1.18);
        n.rotation.y = animState.time * 2.4 + i;
      }
    } else {
      recallHaloGroup.visible = false;
    }
  }

  return {
    root,
    bodyMesh,
    bodyGeometry,
    skinMaterial,
    animState,
    setEnvironmentScale,
    triggerBoop,
    placeAt,
    resetPlacement,
    isPlaced: () => isPlaced,
    getAnchorPosition: () => anchorPos,
    update,
    setSmileWidth,
    setSmileJoy,
    setSmileLiveliness,
    setExpressionPreset,
    triggerARFacialExpressionSet,
    triggerRecallExpression: (options = {}) => triggerARFacialExpressionSet('activeRecallMemory', {
      duration: Number(options.duration) || 6.5,
      intensity: Number(options.intensity) || 1.1,
      forceInNonAR: options.forceInNonAR !== false,
      animationSet: ['recallHoloRing', 'curiousHeadNod', 'sapphireMemoryGlow', 'empatheticSmile']
    }),
    clearARFacialExpression,
    getARFacialExpressionState,
    triggerPetting,
    equipAccessory,
    unequipAccessory,
    toggleAccessory,
    isAccessoryEquipped,
    getEquippedAccessories: () => Array.from(equippedAccessories),
    setSpeechViseme: (openness) => {
      animState.targetSpeechViseme = Math.max(0, Math.min(1.2, Number(openness) || 0));
    },
    setSleepMode: (sleeping) => {
      animState.isSleeping = !!sleeping;
    },
    toggleSleepMode: () => {
      animState.isSleeping = !animState.isSleeping;
      return animState.isSleeping;
    },
    isSleeping: () => animState.isSleeping,
    getSleepBlend: () => animState.sleepBlend,
    triggerSalto,
    isSaltoActive: () => isSalto,
    getSmileParams: () => ({
      width: animState.smileWidthBase,
      joy: animState.smileJoyBase,
      liveliness: animState.smileLiveliness
    })
  };
}

