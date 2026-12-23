// @ts-nocheck -- TODO: migrate to strict checkJs
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createBlobCreature } from './blobCreature.js';
import { createGPUFurPhysics } from './gpuPhysics.js';
import { createGPUFurSystem } from './furSystem.js';
import { createMinimalUI, FUR_PRESETS } from './ui.js';
import { createEnvironmentManager } from './environments.js';
import { createCosmicCompanion } from './cosmicCompanion.js';
import { createMiniFluffCompanion } from './miniFluffCompanion.js';
import { voiceEngine } from './ai/voiceEngine.js';
import { vitalityEngine } from './ai/vitalityEngine.js';
import { initPWAInstallManager } from './ai/pwaInstallManager.js';
import { initUIAutoFadeManager, uiAutoFadeManager } from './ai/uiAutoFadeManager.js';
import { recordSimulationInteraction } from './ai/offlineSyncManager.js';
import { personalizationManager } from './ai/personalizationManager.js';
import { applyBreed } from './shop/creatureBreeds.js';
import { createConfidenceAura3D } from './confidenceAura3D.js';
import { ekotoneMemoryDB } from './ai/ekotoneMemoryDB.js';
import { polishKnowledgeEngine } from './ai/polishKnowledgeEngine.js';
import { sovereignSignatureChain } from './security/sovereignSignatureChain.js';
import { hud4DController } from './ai/hud4DController.js';
import { socialInteractionManager } from './ai/socialInteractionManager.js';
import { localModelBridge } from './ai/localModelBridge.js';
import { advancedVoiceEngine } from './ai/advancedVoiceEngine.js';
import { puffikSpeechEvolution } from './ai/puffikSpeechEvolution.js';
import { publicReleasePolicy, isSingleFeatureQuantumDemo } from './config/publicReleasePolicy.js';
import { initDemoShowcase } from './ui/demoShowcase.js';
import { t, getLang, subscribeLang, getEnvDisplayName } from './config/i18n.js';
import { ekotoneVoiceModule } from './ai/ekotoneVoiceModule.js';
import { openNeuroVoiceMonitorModal, toggleNeuroVoiceCompactHUD, setNeuroVoiceHooks } from './ui/neuroVoiceMonitorModal.js';
import { toggleSynapticFloatingWindow } from './ui/synapticPhysicsPanel.js';
import { synapticPhysicsEngine } from './ai/synapticPhysicsEngine.js';
import { neuroVoiceTelemetry } from './ai/neuroVoiceTelemetry.js';
import { createSpeechBubble3D } from './ui/speechBubble3D.js';
import { ekotoneSpeechRecognition } from './ai/ekotoneSpeechRecognition.js';
import { ekotoneDuetManager } from './ai/ekotoneDuetManager.js';
import {
  openShortcutsModal,
  toggleShortcutsModal,
  closeShortcutsModal,
  isShortcutsModalOpen
} from './ui/keyboardShortcutsModal.js';
import { quantumController } from './quantum/quantumTechCatalog.js';
import { quantumAudioSynth } from './quantum/quantumAudioSynth.js';
import { createQuantum3DBridge } from './quantum/quantum3DBridge.js';

const singleFeatureQuantumDemo = isSingleFeatureQuantumDemo();
if (singleFeatureQuantumDemo && typeof document !== 'undefined' && document.body) {
  document.body.classList.add('single-feature-quantum-demo');
}

const container = document.getElementById('canvas-container');
const uiContainer = document.getElementById('ui-root');
const hudHint = document.getElementById('hud-hint');

function getDefaultHudHint(envId = simState?.environment) {
  if (envId === 'ar') {
    return t('hudArActive');
  }
  return publicReleasePolicy.isPublicLockActive()
    ? t('hudDefaultLocked')
    : t('hudDefaultUnlocked');
}

if (hudHint) {
  hudHint.textContent = publicReleasePolicy.isPublicLockActive()
    ? t('hudDefaultLocked')
    : t('hudDefaultUnlocked');
}

subscribeLang(() => {
  if (hudHint) {
    hudHint.textContent = getDefaultHudHint();
  }
});

const urlSearchParams = new URLSearchParams(window.location.search);
const forceWebGL = urlSearchParams.get('gpuFur') === '0' || urlSearchParams.get('mode') === 'webgl';
const initialGpuFur = !forceWebGL;

let _commercePortalModPromise = null;
function openCommercePortalLazy(opts) {
  if (!_commercePortalModPromise) {
    _commercePortalModPromise = import('./shop/commercePortalModal.js').catch((err) => {
      _commercePortalModPromise = null;
      throw err;
    });
  }
  _commercePortalModPromise.then((mod) => mod.createCommercePortalModal(opts)).catch((err) => {
    console.warn('Nie udało się otworzyć portalu licencji:', err);
  });
}

function isDirectOwnerSetupUrl() {
  const sp = new URLSearchParams(window.location.search);
  const h = String(window.location.hash || '').toLowerCase();
  return sp.get('setup') === 'owner' || sp.get('owner') === '1' || h === '#owner-setup' || h === '#owner';
}

let _directOwnerBootTriggered = false;
if (isDirectOwnerSetupUrl()) {
  _directOwnerBootTriggered = true;
  if (!document.getElementById('ekotone-commerce-portal-modal')) {
    openCommercePortalLazy({ initialTab: 'owner_setup' });
  }
}
window.addEventListener('hashchange', () => {
  if (isDirectOwnerSetupUrl() && !document.getElementById('ekotone-commerce-portal-modal')) {
    openCommercePortalLazy({ initialTab: 'owner_setup' });
  }
});

// Initial state from our Sakura Mochi preset + Studio environment (WebGPU Fur mode by default, WebGL fallback / toggleable)
const simState = {
  ...FUR_PRESETS[0],
  keyColor: '#fff7ed',
  lightAngle: -74,
  lightIntensity: 1.35,
  rimIntensity: 1.35,
  windStrength: 0.95,
  environment: 'studio',
  gpuFurEnabled: initialGpuFur,
  smileWidth: 1.50,
  smileJoy: 0.85,
  smileLiveliness: 0.90,
  expressionPreset: 'beamingJoy'
};

// 1. Initialize WebGL2 Renderer with alpha: true so the soft CSS radial studio or AR camera backdrop shines through
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    alpha: true
  });
} catch {
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      failIfMajorPerformanceCaveat: false
    });
  } catch (webglErr) {
    document.getElementById('ekotone-boot-chip')?.remove();
    if (container) {
      const box = document.createElement('div');
      box.id = 'ekotone-webgl-fallback';
      box.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:#07090e;color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;text-align:center;';
      const card = document.createElement('div');
      card.style.cssText = 'max-width:460px;padding:20px;border-radius:14px;background:#0f172a;border:1px solid #334155;';
      const h = document.createElement('h2');
      h.textContent = 'WebGL niedostępny w tej przeglądarce';
      h.style.cssText = 'margin:0 0 8px 0;font-size:17px;color:#fbbf24;';
      const p = document.createElement('p');
      p.textContent = 'Scena 3D Ekotone wymaga włączonej akceleracji WebGL, ale panel Licencje i EKOTONE OWNER SETUP w prawym górnym rogu działa normalnie.';
      p.style.cssText = 'margin:0;font-size:13px;color:#cbd5e1;line-height:1.5;';
      card.append(h, p);
      box.appendChild(card);
      container.appendChild(box);
    }
    throw webglErr;
  }
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);
hud4DController.detectRendererCapabilities(renderer);

renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  if (hudHint) {
    hudHint.textContent = 'Kontekst WebGL chwilowo zawieszony — oczekiwanie na przywrócenie GPU...';
  }
}, false);

renderer.domElement.addEventListener('webglcontextrestored', () => {
  if (hudHint) {
    hudHint.textContent = 'Kontekst WebGL przywrócony pomyślnie.';
  }
}, false);

// 2. Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  80
);
camera.position.set(0.0, 0.45, 6.4);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.6;
controls.maxDistance = 15.0;
controls.maxPolarAngle = Math.PI * 0.62;
controls.target.set(0, 0.05, 0);

// 3. Synchronized 3-Point Studio Lighting Rig
const keyLight = new THREE.DirectionalLight('#fff7ed', simState.lightIntensity * 1.4);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0005;
keyLight.shadow.radius = 2.5;
keyLight.shadow.camera.left = -2.2;
keyLight.shadow.camera.right = 2.2;
keyLight.shadow.camera.top = 2.2;
keyLight.shadow.camera.bottom = -2.2;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 10.0;
keyLight.shadow.camera.updateProjectionMatrix();
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#c4b5fd', simState.rimIntensity * 1.2);
rimLight.position.set(-2.4, 1.8, -3.2);
scene.add(rimLight);

const hemiLight = new THREE.HemisphereLight('#f5d0fe', '#1e1b4b', 0.85);
scene.add(hemiLight);

// 4. Create Stylized Blob Creature ("Mochi-Puff") + Hybrid GPU Fur + GPGPU Physics
const creature = createBlobCreature();
creature.setSmileWidth(simState.smileWidth);
creature.setSmileJoy(simState.smileJoy);
creature.setSmileLiveliness(simState.smileLiveliness);
creature.setExpressionPreset(simState.expressionPreset);
scene.add(creature.root);

const gpuPhysics = createGPUFurPhysics(renderer);
// Automatic WebGL fallback if GPGPU ping-pong physics is unsupported by the device/browser
if (simState.gpuFurEnabled && !gpuPhysics.isGPGPUActive) {
  simState.gpuFurEnabled = false;
}
const furSystem = createGPUFurSystem(creature.bodyGeometry, simState);

// Attach both the 64-layer GPU shells and 60,000 instanced hair strands to creature root
creature.root.add(furSystem.shellMesh);
creature.root.add(furSystem.strandMesh);

// Initialize multi-environment manager (Studio, Multiverse, Sunny Meadow, Cozy Highrise, AR Camera)
const envManager = createEnvironmentManager({
  scene,
  renderer,
  container,
  keyLight,
  rimLight,
  hemiLight,
  furSystem,
  camera
});

// Initialize zero-G Cosmic Companion ("Gwiezdny Pływak") orbiting in space
const cosmicCompanion = createCosmicCompanion(scene);

// Initialize Miniature Furry Companion ("Puffik — Mały Włochacz Przyjaciel") sharing 3D scene lighting
const miniCompanion = createMiniFluffCompanion(scene, simState);
miniCompanion.setVisible(false);

// Initialize 3D Confidence Particle Aura orbiting Ekotone (synced to Neuro-Voice confidence & frequency)
const confidenceAura = createConfidenceAura3D(scene);

// Initialize 3D Quantum Bell Optical Tether & Phase Halo (Ekotone ↔ Puffik)
const quantum3DBridge = createQuantum3DBridge(scene);

function syncMiniCompanionLighting() {
  if (!miniCompanion || !furSystem?.sharedUniforms) return;
  const u = furSystem.sharedUniforms;
  miniCompanion.syncLighting({
    keyLightDir: u.uKeyLightDir.value,
    keyLightColor: u.uKeyLightColor.value,
    keyLightIntensity: u.uKeyLightIntensity.value,
    rimLightDir: u.uRimLightDir.value,
    rimLightColor: u.uRimLightColor.value,
    rimIntensity: u.uRimIntensity.value,
    envSkyColor: u.uEnvSkyColor.value,
    envGroundColor: u.uEnvGroundColor.value,
    envTintStrength: u.uEnvTintStrength.value,
    windStrength: u.uWindStrength.value
  });
}

// Helper to synchronize Key Light angle, color & intensity between scene lights and GLSL uniforms
function updateLightingFromState() {
  const rad = (simState.lightAngle * Math.PI) / 180.0;
  const lx = Math.sin(rad) * 2.8;
  const ly = 2.1;
  const lz = Math.cos(rad) * 2.8;

  keyLight.position.set(lx, ly, lz);
  keyLight.intensity = simState.lightIntensity * 1.35;
  rimLight.intensity = simState.rimIntensity * 1.15;
  if (simState.keyColor) {
    keyLight.color.set(simState.keyColor);
    furSystem.sharedUniforms.uKeyLightColor.value.set(simState.keyColor);
  }

  furSystem.sharedUniforms.uKeyLightDir.value.set(lx, ly, lz).normalize();
  furSystem.sharedUniforms.uKeyLightIntensity.value = simState.lightIntensity;
  furSystem.sharedUniforms.uRimIntensity.value = simState.rimIntensity;

  // Match under-skin color to darkened base root color so skin blends seamlessly
  creature.skinMaterial.color.set(simState.baseColor).multiplyScalar(0.55);

  syncMiniCompanionLighting();
}

// Helper to center the camera & OrbitControls point-of-focus on Mochi-Puff with appropriate framing across environments
function applyCameraFramingForEnvironment(envId) {
  const isDesk = envId === 'highrise';
  const isAR = envId === 'ar';
  const s = (isDesk || isAR) ? 0.25 : 1.0;
  // In Cozy Desk view, place Mochi slightly forward (+Z) and slightly left (-X) so its fur never intersects the keyboard
  const deskX = isDesk ? -0.14 : 0.0;
  const deskZ = isDesk ? 0.42 : 0.0;
  creature.setEnvironmentScale(s, deskX, deskZ);

  const isMobile = window.matchMedia('(max-width: 768px)').matches;
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const mobileZoomOut = isMobile
    ? Math.max(1.45, Math.min(1.95, 0.82 / Math.max(0.42, aspect)))
    : 1.0;

  if (isAR) {
    // In AR mode, Mochi is rendered at 1/4 size (s = 0.25) while keeping camera at full room distance
    // so Mochi looks miniature in the real room instead of filling the view
    const targetY = -0.94 * (1.0 - s) + 0.05 * s;
    controls.target.set(0.0, targetY, 0.0);
    camera.position.set(0.0, 0.35, 6.2 * mobileZoomOut);
    controls.minDistance = 1.4;
    controls.maxDistance = 14.0 * mobileZoomOut;
    controls.update();
  } else {
    // At scale s, Mochi-Puff's baseY is -0.94 * (1 - s), and its visual center is baseY + 0.05 * s
    const targetY = -0.94 * (1.0 - s) + 0.05 * s;
    controls.target.set(deskX, targetY, deskZ);
    camera.position.set(deskX, targetY + 0.40 * s, deskZ + 6.4 * s * mobileZoomOut);
    controls.minDistance = 2.6 * s;
    controls.maxDistance = 15.0 * s * mobileZoomOut;
    controls.update();
  }
}

function applyEnvironmentPreset(envId) {
  const prevEnv = simState.environment;
  simState.environment = envId;

  // When switching from AR mode to another view, reset Mochi's position to its original spot
  if (typeof creature !== 'undefined' && creature.resetPlacement) {
    if ((prevEnv === 'ar' && envId !== 'ar') || (envId !== 'ar' && creature.isPlaced && creature.isPlaced())) {
      creature.resetPlacement(false);
    }
  }

  const envPreset = envManager.setEnvironment(envId);
  const u = furSystem.sharedUniforms;
  if (envPreset) {
    if (envPreset.keyColor !== undefined) {
      simState.keyColor = envPreset.keyColor;
    }
    simState.lightAngle = envPreset.lightAngle;
    simState.lightIntensity = envPreset.lightIntensity;
    simState.rimIntensity = envPreset.rimIntensity;
    simState.windStrength = envPreset.windStrength;
    u.uWindStrength.value = envPreset.windStrength;
  }
  applyCameraFramingForEnvironment(envId);
  updateLightingFromState();
  if (voiceEngine.setARModeActive) {
    voiceEngine.setARModeActive(envId === 'ar');
  }
  if (hudHint) {
    hudHint.textContent = getDefaultHudHint(envId);
  }
}

const ALLOWED_ENV_IDS = new Set(['studio', 'multiverse', 'meadow', 'highrise', 'ar']);
const urlEnvParam = new URLSearchParams(window.location.search).get('env');
const initialEnvId = urlEnvParam && ALLOWED_ENV_IDS.has(urlEnvParam) ? urlEnvParam : simState.environment;
applyEnvironmentPreset(initialEnvId);

// 5. Build Minimalist UI Controls
const ui = createMinimalUI(uiContainer, simState, (key, value) => {
  const u = furSystem.sharedUniforms;
  switch (key) {
    case 'environment': {
      applyEnvironmentPreset(value);
      ui.syncUI();
      break;
    }
    case 'toggleGPUFur': {
      const enabled = Boolean(value);
      simState.gpuFurEnabled = enabled;
      furSystem.setGPUFurEnabled(enabled);
      ui.setGPUFurEnabled(enabled);
      if (hudHint) {
        const isEn = getLang() === 'en';
        hudHint.textContent = enabled
          ? isEn
            ? 'WebGPU Fur ON (Default) · 64 volumetric shells + 60k 3D strands + GPGPU physics'
            : 'Futro WebGPU WŁ (Domyślne) · 64 powłoki wolumetryczne + 60 tys. pasm 3D + fizyka GPGPU'
          : isEn
            ? 'WebGL Mode ON · Lightweight analytical fur · Switch back to WebGPU anytime'
            : 'Tryb WebGL WŁ · Lekkie futro analityczne · Przełącz z powrotem na WebGPU w dowolnej chwili';
      }
      break;
    }
    case 'arToggleMirror': {
      const mirrored = envManager.toggleMirror();
      ui.setMirrorLabel(mirrored);
      break;
    }
    case 'arFlipCamera':
      envManager.flipCamera();
      break;
    case 'furLength':
      u.uFurLength.value = value;
      break;
    case 'furDensity':
      furSystem.updateDensity(value);
      break;
    case 'clumping':
      u.uClumping.value = value;
      break;
    case 'curliness':
      u.uCurliness.value = value;
      break;
    case 'baseColor':
      u.uBaseColor.value.set(value);
      creature.skinMaterial.color.set(value).multiplyScalar(0.55);
      break;
    case 'tipColor':
      u.uTipColor.value.set(value);
      break;
    case 'roughness':
      u.uRoughness.value = value;
      break;
    case 'specular':
      u.uSpecular.value = value;
      break;
    case 'keyColor':
    case 'lightAngle':
    case 'lightIntensity':
    case 'rimIntensity':
      updateLightingFromState();
      break;
    case 'windStrength':
      u.uWindStrength.value = value;
      syncMiniCompanionLighting();
      break;
    case 'toggleRecordMode': {
      isRecordMode = Boolean(value);
      if (isRecordMode) {
        currentDPR = 1.0;
        renderer.setPixelRatio(1.0);
        document.body.classList.add('record-mode');
        furSystem.updateDensity(0.48);
        if (hudHint) {
          hudHint.textContent = 'Tryb Nagrania WŁ · 1x DPR · Blokada 60 FPS';
        }
      } else {
        currentDPR = targetDPR;
        renderer.setPixelRatio(targetDPR);
        document.body.classList.remove('record-mode');
        furSystem.updateDensity(simState.furDensity || 0.75);
      }
      break;
    }
    case 'setDPR': {
      targetDPR = value === '1x' ? 1.0 : (value === '1.5x' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2));
      currentDPR = targetDPR;
      renderer.setPixelRatio(currentDPR);
      break;
    }
    case 'toggleAutoFPSGuard': {
      autoFPSGuard = Boolean(value);
      break;
    }
    case 'smileWidth':
      simState.smileWidth = value;
      creature.setSmileWidth(value);
      break;
    case 'smileJoy':
      simState.smileJoy = value;
      creature.setSmileJoy(value);
      break;
    case 'smileLiveliness':
      simState.smileLiveliness = value;
      creature.setSmileLiveliness(value);
      break;
    case 'expressionPreset':
      simState.expressionPreset = value;
      creature.setExpressionPreset(value);
      break;
    case 'triggerSmileGiggle':
      creature.triggerBoop();
      boopShockwave = 1.0;
      break;
    case 'plasmaMode':
      simState.plasmaMode = Boolean(value);
      furSystem.setPlasmaMode(simState.plasmaMode);
      ui.setPlasmaModeActive(simState.plasmaMode);
      break;
    case 'hairstyle':
      simState.hairstyle = Number(value) || 0;
      furSystem.setHairstyle(simState.hairstyle);
      ui.setHairstyleActive(simState.hairstyle);
      break;
    case 'toggleSleep': {
      const isSleep = Boolean(value);
      creature.setSleepMode(isSleep);
      envManager.setSleepMode(isSleep);
      furSystem.setSleepDim(isSleep ? 1.0 : 0.0);
      ui.setSleepModeActive(isSleep);
      demoShowcase?.setSleepState(isSleep);
      if (hudHint) {
        hudHint.textContent = isSleep ? t('hudSleepOn') : t('hudSleepOff');
      }
      break;
    }
    case 'advanceEpoch': {
      const ep = envManager.advanceCosmicEpoch();
      if (ep?.keyLightCol) {
        simState.keyColor = ep.keyLightCol;
        updateLightingFromState();
      } else {
        syncMiniCompanionLighting();
      }
      ui.setEpochLabel(ep.name);
      if (hudHint) {
        hudHint.textContent = `Kosmiczna epoka Multiwersum: ${ep.name}`;
      }
      break;
    }
    case 'toggleCompanion': {
      const vis = cosmicCompanion.toggleVisible();
      if (hudHint) {
        hudHint.textContent = vis
          ? 'Towarzysz kosmiczny „Gwiezdny Pływak” krąży na orbicie'
          : 'Gwiezdny Pływak powrócił w głęboką przestrzeń';
      }
      break;
    }
    case 'triggerSalto': {
      const saltoType = value || 'frontflip';
      const starPos = (cosmicCompanion && cosmicCompanion.getCorePosition) ? cosmicCompanion.getCorePosition() : null;
      ekotoneVoiceModule.recordInteraction('salto', { saltoType });
      creature.triggerSalto(saltoType, starPos, () => {
        boopShockwave = 1.0;
        if (saltoType === 'starDance' && cosmicCompanion && cosmicCompanion.triggerCosmicDance) {
          cosmicCompanion.triggerCosmicDance();
        }
      });
      if (hudHint) {
        const labels = {
          frontflip: '🤸‍♂️ Salto w przód 360° z wyskokiem!',
          backflip: '🤸‍♀️ Salto w tył 360° z miękkim lądowaniem!',
          corkscrew: '🌀 Zero-G Kosmiczny Piruet 360°!',
          starDance: '⭐ Gwiezdny Taniec i skok ku gwieździe!'
        };
        hudHint.textContent = labels[saltoType] || 'Salto!';
      }
      break;
    }
    case 'triggerSpeech': {
      openVoiceStudioLazy();
      break;
    }
    case 'togglePerformanceMode': {
      performanceMode = Boolean(value);
      furSystem.setPerformanceMode(performanceMode);
      miniCompanion.setPerformanceMode(performanceMode);
      if (performanceMode) {
        currentDPR = 1.0;
        renderer.setPixelRatio(1.0);
      } else {
        currentDPR = targetDPR;
        renderer.setPixelRatio(targetDPR);
      }
      ui.setPerformanceModeActive(performanceMode);
      if (hudHint) {
        hudHint.textContent = performanceMode
          ? '⚡ Tryb Ultra-Wydajności (60 FPS Mobile): AKTYWNY · 1x DPR · 24 powłoki · 18 tys. pasm'
          : 'Pełna jakość GPU WŁ · 64 powłoki · 60 tys. pasm';
      }
      break;
    }
    case 'arToggleTapPlace':
      tapToPlaceEnabled = Boolean(value);
      break;
    case 'arToggleLightEst': {
      const enabled = Boolean(value);
      envManager.setLightEstimationEnabled(enabled);
      if (hudHint) {
        hudHint.textContent = enabled
          ? 'Światło kamery AR WŁ · Próbkowanie barwy, kierunku i jasności pokoju'
          : 'Światło kamery AR WYŁ · Przywrócono neutralne światło studyjne';
      }
      break;
    }
    case 'arResetPosition':
      creature.resetPlacement();
      envManager.resetARAnchor();
      if (hudHint) {
        hudHint.textContent = 'Ekotone wyśrodkowany · Dotknij ekranu, aby postawić go na wykrytej powierzchni';
      }
      break;
    case 'toggleCreaturesCount': {
      const nextCount = publicReleasePolicy.toggleCreaturesCount();
      const twoCreatures = nextCount === 2;
      miniCompanion.setVisible(twoCreatures);
      if (twoCreatures) {
        miniCompanion.triggerSummonHop?.();
      }
      ui.setCreaturesCount?.(nextCount);
      demoShowcase?.setCreaturesCount(nextCount);
      if (hudHint) {
        hudHint.textContent = twoCreatures ? t('hudTwoCreatures') : t('hudOneCreature');
      }
      break;
    }
    case 'capturePostcard':
      capturePostcardPNG();
      break;
    case 'toggleCinemaMode':
      demoShowcase?.toggleCinemaMode();
      break;
    case 'openWelcomeCard':
      demoShowcase?.openWelcomeCard();
      break;
    case 'openReleaseGate':
      openReleaseGateLazy({
        onNotify: (msg) => {
          if (hudHint) hudHint.textContent = msg;
        }
      });
      break;
    case 'openCommercePortal':
      openCommercePortalLazy({
        initialTab: value === 'tiers' ? 'tiers' : 'owner_setup'
      });
      break;
    case 'openStore':
      if (publicReleasePolicy.isFeatureUnlocked('shopWarehouse')) {
        openStoreLazy();
      }
      break;
    case 'openTerminal':
      if (publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge')) {
        openTerminalLazy();
      }
      break;
    case 'openPersonalization':
      if (!publicReleasePolicy.isPublicLockActive()) {
        openPersonalizationLazy();
      }
      break;
    case 'openGuide':
      if (!publicReleasePolicy.isPublicLockActive()) {
        openInteractiveGuideLazy();
      }
      break;
    case 'openQuantumLab':
      openQuantumLabLazy();
      break;
    case 'openShortcuts':
      openShortcutsModal();
      break;
    default:
      break;
  }
});

// Leniwe ładowanie ciężkich modułów modalnych i Strefy Właściciela (zmniejsza paczkę startową dla GitHub Pages i mobile)
let _storeModPromise = null;
let _storeInitialized = false;
async function ensureStoreModule() {
  if (!_storeModPromise) {
    _storeModPromise = import('./shop/storeUI.js');
  }
  const mod = await _storeModPromise;
  if (!_storeInitialized) {
    _storeInitialized = true;
    mod.initStoreUI({
      blobCreature: creature,
      onNotification: (msg) => {
        if (hudHint) hudHint.textContent = msg;
      }
    });
  }
  return mod;
}
function openStoreLazy(options) {
  if (singleFeatureQuantumDemo) return;
  ensureStoreModule().then((mod) => mod.openStore(options)).catch(() => {});
}

let _terminalModPromise = null;
let _terminalInitialized = false;
async function ensureTerminalModule() {
  if (!_terminalModPromise) {
    _terminalModPromise = import('./ai/terminalUI.js');
  }
  const mod = await _terminalModPromise;
  if (!_terminalInitialized) {
    _terminalInitialized = true;
    mod.initTerminalUI({
      blobCreature: creature,
      furSystem,
      onNotification: (msg) => {
        if (hudHint) hudHint.textContent = msg;
      }
    });
  }
  return mod;
}
function openTerminalLazy(tab) {
  if (singleFeatureQuantumDemo) return;
  ensureTerminalModule().then((mod) => mod.openTerminal(tab)).catch(() => {});
}

setNeuroVoiceHooks({
  onGravityChange: (g) => gpuPhysics.setGravity?.(g)
});

let _voiceStudioModPromise = null;
function openVoiceStudioLazy() {
  if (singleFeatureQuantumDemo) return;
  if (!_voiceStudioModPromise) {
    _voiceStudioModPromise = import('./ui/voiceStudioModal.js');
  }
  _voiceStudioModPromise
    .then((mod) => {
      mod.setVoiceStudioHooks?.({
        onGravityChange: (g) => gpuPhysics.setGravity?.(g)
      });
      mod.openVoiceStudioModal();
    })
    .catch(() => {});
}

let _quantumFurHudPromise = null;
let _quantumFurHudHooksBound = false;
let _prevFurSimCollapsed = false;

function triggerSceneQuantumCollapse(source = 'hud') {
  const res = quantumController.triggerFurCollapse({ source });
  const sym = quantumController.state.symbiosis;
  boopShockwave = Math.max(boopShockwave, 1.35);
  creature.triggerBoop?.();
  if (miniCompanion.isVisible()) {
    if (res.bitstring && res.bitstring[1] === '1') {
      miniCompanion.triggerMiniPirouette?.();
    } else {
      miniCompanion.triggerBoop?.();
    }
  }
  if (sym.collapseAudio) {
    quantumAudioSynth.playCollapseChime(res?.bitstring, res?.entanglementBefore ?? 0.5);
  }
  if (sym.grantXp) {
    ekotoneVoiceModule.recordInteraction('boop', { amount: 2 });
  }
  neuroVoiceTelemetry.recordPhysicsStimulus('quantum_collapse', {
    velocity: 1.4,
    bitstring: res?.bitstring
  });
  if (_quantumFurHudPromise) {
    _quantumFurHudPromise.then((hud) => hud.flashQuantumFurHudCollapse?.()).catch(() => {});
  }
  if (hudHint && res?.bitstring) {
    hudHint.textContent = getLang() === 'en'
      ? `⚛️ Measured (${source}) → collapsed to |${res.bitstring}⟩!`
      : `⚛️ Pomiar (${source}) → kolaps stanu futra do |${res.bitstring}⟩!`;
  }
  return res;
}

function launchQuantumFurSimulation(opts = {}) {
  const nextCount = publicReleasePolicy.setCreaturesCount(2);
  miniCompanion.setVisible(nextCount === 2);
  miniCompanion.triggerSummonHop?.();
  ui.setCreaturesCount?.(nextCount);
  demoShowcase?.setCreaturesCount(nextCount);

  quantumController.startFurSimulation({
    regime: opts.regime || 'bell_entanglement'
  });

  if (!_quantumFurHudPromise) {
    _quantumFurHudPromise = import('./ui/quantumFurHud.js');
  }
  _quantumFurHudPromise.then((hud) => {
    if (!_quantumFurHudHooksBound) {
      _quantumFurHudHooksBound = true;
      hud.setQuantumFurHudHooks({
        onCollapse: (src) => triggerSceneQuantumCollapse(src || 'hud'),
        onOpenLab: () => {
          openQuantumLabLazy('core');
        },
        onStop: () => {
          if (hudHint) {
            hudHint.textContent = getLang() === 'en'
              ? 'Quantum fur simulation stopped.'
              : 'Zatrzymano symulację kwantową futra.';
          }
        }
      });
    }
    hud.openQuantumFurHud();
  }).catch(() => {});

  if (hudHint) {
    hudHint.textContent = getLang() === 'en'
      ? '⚛️ Live Bell |Φ+⟩ fur simulation active — click Ekotone or Puffik to collapse!'
      : '⚛️ Symulacja kwantowa futra Bella |Φ+⟩ aktywna — kliknij Ekotone lub Puffika, aby wywołać kolaps!';
  }
}

let _quantumLabModPromise = null;
let _quantumHooksBound = false;
function openQuantumLabLazy(initialTab = null) {
  if (singleFeatureQuantumDemo) return;
  if (!_quantumLabModPromise) {
    _quantumLabModPromise = import('./ui/quantumLabModal.js');
  }
  _quantumLabModPromise.then((mod) => {
    if (!_quantumHooksBound) {
      _quantumHooksBound = true;
      mod.setQuantumLabHooks({
        onMeasureCollapse: (res) => {
          const sym = quantumController.state.symbiosis;
          boopShockwave = 1.2;
          creature.triggerBoop?.();
          if (miniCompanion.isVisible()) {
            miniCompanion.triggerMiniPirouette?.();
          }
          if (sym.collapseAudio) {
            quantumAudioSynth.playCollapseChime(res?.bitstring, quantumController.statevector.getEntanglementEntropy(0));
          }
          if (sym.grantXp) {
            ekotoneVoiceModule.recordInteraction('boop', { amount: 2 });
          }
          if (hudHint && res?.bitstring) {
            hudHint.textContent = getLang() === 'en'
              ? `⚛️ Quantum measurement collapsed to |${res.bitstring}⟩!`
              : `⚛️ Kolaps funkcji falowej Ekotone do stanu |${res.bitstring}⟩!`;
          }
        },
        onQuantumAction: (info) => {
          const sym = quantumController.state.symbiosis;
          const ent = quantumController.statevector.getEntanglementEntropy(0);
          if (sym.collapseAudio) {
            if (info?.type === 'qec_decode') {
              quantumAudioSynth.playQecRecoverySweep(3);
            } else {
              quantumAudioSynth.playGatePulse(info?.gate || 'H', ent);
            }
          }
          if (sym.grantXp) {
            ekotoneVoiceModule.recordInteraction('tick', { amount: 2 });
          }
        },
        onSummonTwoCreatures: () => {
          const nextCount = publicReleasePolicy.setCreaturesCount(2);
          miniCompanion.setVisible(nextCount === 2);
          miniCompanion.triggerSummonHop?.();
          ui.setCreaturesCount?.(nextCount);
          demoShowcase?.setCreaturesCount(nextCount);
        },
        onLaunchFurSimulation: (opts) => {
          launchQuantumFurSimulation(opts);
        }
      });
    }
    mod.openQuantumLabModal(initialTab);
  }).catch(() => {});
}

let _releaseGateModPromise = null;
function openReleaseGateLazy(opts) {
  if (!_releaseGateModPromise) {
    _releaseGateModPromise = import('./ui/releaseGateModal.js');
  }
  _releaseGateModPromise.then((mod) => mod.openReleaseGateModal(opts)).catch(() => {});
}

let _personalizationModPromise = null;
let _personalizationCtxBound = false;
async function openPersonalizationLazy(initialSection = null) {
  if (!_personalizationModPromise) {
    _personalizationModPromise = import('./ai/personalizationModal.js');
  }
  const mod = await _personalizationModPromise;
  if (!_personalizationCtxBound) {
    _personalizationCtxBound = true;
    mod.setPersonalizationRuntimeContext({
      blobCreature: creature,
      furSystem,
      envManager,
      cosmicCompanion,
      onNotification: (msg) => {
        if (hudHint) hudHint.textContent = msg;
      }
    });
  }
  mod.openPersonalizationWindow(initialSection);
}

let _persistentHudPromise = null;
let _persistentHudMod = null;
async function getPersistentHudMod() {
  if (!_persistentHudPromise) {
    _persistentHudPromise = import('./ai/persistentTerminalOverlay.js').then((mod) => {
      _persistentHudMod = mod;
      return mod;
    });
  }
  return _persistentHudPromise;
}

let _holoHudPromise = null;
let _holoHudMod = null;
async function getHoloHudMod() {
  if (!_holoHudPromise) {
    _holoHudPromise = import('./ui/HUD.js').then((mod) => {
      _holoHudMod = mod;
      return mod;
    });
  }
  return _holoHudPromise;
}

let _guideModPromise = null;
let _guideHandlersBound = false;
async function ensureGuideModule() {
  if (!_guideModPromise) {
    _guideModPromise = import('./ui/interactiveGuide.js');
  }
  const mod = await _guideModPromise;
  if (!_guideHandlersBound) {
    _guideHandlersBound = true;
    mod.setInteractiveGuideHandlers({
      switchHoloTab: (tabId, spotlightSel) => {
        const hud = _holoHudMod?.holographicHUD;
        if (!hud) return;
        if (hud.collapsed) {
          hud.collapsed = false;
          hud.syncControlsUI?.();
        }
        hud.setHoloTab?.(tabId);
        if (spotlightSel) mod.spotlightMenuElement(spotlightSel);
      },
      loadRecommendedBrowserModel: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('model');
        localModelBridge.loadBrowserModel(localModelBridge.webgpuModelId);
        mod.spotlightMenuElement('#holo-ai-status-text');
      },
      detectLocalPcModels: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('model');
        localModelBridge.setProvider('ollama');
        hud?.syncAiBridgeUI?.();
        localModelBridge.detectLocalServerModels('ollama');
        mod.spotlightMenuElement('#holo-ai-pc-select');
      },
      runQuickAiTest: () => handleQuickAiTest(),
      cycleHoloProjection: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('optics');
        hud?.btnProjMode?.click?.();
        mod.spotlightMenuElement('#holo-btn-proj-mode');
      },
      pulseKnowledgeNode: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('optics');
        hud?.triggerKnowledgeImpulse?.(1, { source: 'interactive_guide' });
        mod.spotlightMenuElement('#holo-btn-pulse-node');
      },
      toggleUniverseAtlas: () => {
        _holoHudMod?.universeLightMap?.toggleAtlas?.();
        _holoHudMod?.holographicHUD?.syncControlsUI?.();
      },
      enableHandGuideFormation: () => {
        miniCompanion.setVisible(true);
        miniCompanion.setFormationMode?.('hand_guide');
        const hud = _holoHudMod?.holographicHUD;
        if (hud) {
          hud.companionFormationMode = 'hand_guide';
          hud.setHoloTab?.('creatures');
          hud.syncControlsUI?.();
          hud.syncSocialUI?.();
        }
        mod.spotlightMenuElement('#holo-btn-formation-mode');
        if (hudHint) hudHint.textContent = 'Prowadzenie ręką aktywne: ruszaj kursorem po scenie, aby kierować niebieskim Puffikiem!';
      },
      triggerPuffikPirouette: () => {
        miniCompanion.setVisible(true);
        miniCompanion.triggerMiniPirouette();
        if (voiceEngine.playCosmicChime) voiceEngine.playCosmicChime(1.42);
        mod.spotlightMenuElement('#holo-btn-puffik-spin');
      },
      startCreaturesConversation: () => {
        miniCompanion.setVisible(true);
        socialInteractionManager.triggerConversationNow();
        _holoHudMod?.holographicHUD?.syncSocialUI?.();
        mod.spotlightMenuElement('#holo-btn-social-talk');
      },
      cyclePuffikEyeMood: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('creatures');
        hud?.btnEyeMood?.click?.();
        mod.spotlightMenuElement('#holo-btn-eye-mood');
      },
      practicePuffikSpeech: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('creatures');
        hud?.btnPuffikSpeak?.click?.();
        mod.spotlightMenuElement('#holo-puffik-speech-box');
      },
      verifyIntegrityNow: () => {
        const hud = _holoHudMod?.holographicHUD;
        hud?.setHoloTab?.('security');
        hud?.verifyNeuralAndWatermarkIntegrity?.();
        mod.spotlightMenuElement('#holo-sec-verify-status');
      },
      openFileAgentModal: () => {
        import('./security/securityInspectorModal.js')
          .then(({ openSecurityInspectorModal }) => openSecurityInspectorModal({ focusFileAgent: true }))
          .catch(() => {});
      }
    });
  }
  return mod;
}
function openInteractiveGuideLazy(initialTab = null) {
  ensureGuideModule().then((mod) => mod.openInteractiveGuideModal(initialTab)).catch(() => {});
}

if (publicReleasePolicy.isFeatureUnlocked('shopWarehouse')) {
  ensureStoreModule().catch(() => {});
}
if (publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge')) {
  ensureTerminalModule().catch(() => {});
}

// Konfiguracja synchronizacji mowy z pyszczkiem stworzenia
voiceEngine.setSpeechCallbacks({
  onMouthPhoneme: (openness) => {
    if (creature && creature.setSpeechViseme) {
      creature.setSpeechViseme(openness);
    }
  }
});

// Inicjalizacja trójwymiarowego dymka mowy Ekotone i synchronizacji ewolucji mowy
const speechBubble3D = createSpeechBubble3D({
  onMicClick: () => {
    ekotoneSpeechRecognition.toggleListening();
  },
  onStudioClick: () => {
    openVoiceStudioLazy();
  }
});

ekotoneDuetManager.setReferences({ miniCompanion, blobCreature: creature });

ekotoneSpeechRecognition.callbacks.onStart = () => {
  if (hudHint) hudHint.textContent = '🎤 Ekotone słucha... Mów po polsku lub angielsku!';
  speechBubble3D.show('🎤 (Słucham Cię uważnie...)', { levelTitle: 'Mikrofon STT' });
};

ekotoneSpeechRecognition.callbacks.onResult = (transcript) => {
  if (hudHint) hudHint.textContent = `🎤 Rozpoznawanie: "${transcript}"`;
  speechBubble3D.show(`🎤 „${transcript}”`, { levelTitle: 'Mówisz do Ekotone' });
};

ekotoneSpeechRecognition.callbacks.onFinalResult = async (finalText) => {
  if (hudHint) hudHint.textContent = `💬 Usłyszano: "${finalText}". Ekotone odpowiada...`;
  await ekotoneVoiceModule.handleUserSpeechInput(finalText);
};

ekotoneSpeechRecognition.callbacks.onError = (err) => {
  if (hudHint) {
    hudHint.textContent = err === 'not-allowed'
      ? 'Mikrofon: Zezwól na dostęp do mikrofonu w przeglądarce.'
      : 'Mikrofon: Koniec nasłuchiwania.';
  }
};

ekotoneVoiceModule.callbacks.onSpeechStart = (payload) => {
  speechBubble3D.show(payload.text, payload);
  boopShockwave = Math.max(boopShockwave, 0.45);
  if (miniCompanion?.isVisible?.()) {
    miniCompanion.setGazeTarget?.(creature.root.position);
    miniCompanion.triggerMutualGreeting?.();
  }
};

ekotoneVoiceModule.callbacks.onSpeechEnd = () => {
  speechBubble3D.hide();
  if (miniCompanion?.isVisible?.()) {
    miniCompanion.setGazeTarget?.(null);
  }
};

ekotoneVoiceModule.callbacks.onVisemeChange = (openness) => {
  if (creature && creature.setSpeechViseme) {
    creature.setSpeechViseme(openness);
  }
};

ekotoneVoiceModule.callbacks.onLevelPromoted = () => {
  boopShockwave = 1.25;
  if (creature && creature.triggerBoop) {
    creature.triggerBoop();
  }
  if (miniCompanion?.isVisible?.()) {
    miniCompanion.triggerMiniPirouette?.();
  }
};

ekotoneVoiceModule.callbacks.onQuestCompleted = () => {
  boopShockwave = Math.max(boopShockwave, 0.95);
  if (miniCompanion?.isVisible?.()) {
    miniCompanion.triggerSummonHop?.();
  }
};

ekotoneVoiceModule.callbacks.onNotification = (msg) => {
  if (hudHint) {
    hudHint.textContent = msg;
  }
};

const syncVoiceSnapshotToScene = (snap) => {
  if (ui && ui.updateVoiceBadge) {
    ui.updateVoiceBadge(snap);
  }
  const auraColors = snap?.personalityConfig?.auraColors;
  if (confidenceAura?.setPalette && auraColors) {
    confidenceAura.setPalette(auraColors.low, auraColors.high);
  }
};

syncVoiceSnapshotToScene(ekotoneVoiceModule.getSnapshot());
ekotoneVoiceModule.subscribe(syncVoiceSnapshotToScene);

// Synchronizacja triggera ekspresji twarzy 3D w trybie AR napędzanego doświadczeniami
if (voiceEngine.subscribeARExpression) {
  voiceEngine.subscribeARExpression((payload) => {
    if (!creature) return;
    if (payload && payload.cleared) {
      if (creature.clearARFacialExpression) creature.clearARFacialExpression();
      return;
    }
    if (payload && (payload.isRecall || payload.setId === 'activeRecallMemory') && creature.triggerRecallExpression) {
      creature.triggerRecallExpression({
        duration: payload.durationSec || 6.4,
        intensity: payload.intensity || 1.25
      });
    }
    if (payload && (payload.arModeActive || payload.forceTrigger || payload.isRecall) && creature.triggerARFacialExpressionSet) {
      creature.triggerARFacialExpressionSet(payload.setId, {
        intensity: payload.intensity,
        duration: payload.durationSec,
        animationSet: payload.animationSet,
        forceInNonAR: Boolean(payload.forceTrigger || payload.isRecall)
      });
      if (hudHint && (simState.environment === 'ar' || payload.forceTrigger || payload.isRecall)) {
        hudHint.textContent = payload.isRecall
          ? `Wspomnienie Zmian 3D: ${payload.label} · [${(payload.animationSet || []).slice(0, 2).join(', ')}]`
          : `AR Mimika 3D: ${payload.label} · [${(payload.animationSet || []).slice(0, 2).join(', ')}]`;
      }
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('ekotone:switch-ar-and-trigger', () => {
    if (simState.environment !== 'ar') {
      applyEnvironmentPreset('ar');
      if (ui && ui.syncUI) ui.syncUI();
    }
    if (voiceEngine.triggerARFacialExpressionFromExperiences) {
      voiceEngine.triggerARFacialExpressionFromExperiences({
        reason: 'Ręczne wyzwolenie ekspresji twarzy AR na bazie doświadczeń.',
        forceTrigger: true,
        bypassCooldown: true
      });
    }
  });
}

const persistentHudContext = {
  blobCreature: creature,
  furSystem,
  envManager,
  cosmicCompanion,
  miniCompanion,
  onNotification: (msg) => {
    if (hudHint) {
      hudHint.textContent = msg;
    }
  }
};
let persistentHudMounted = false;
if (publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge') || publicReleasePolicy.isFeatureUnlocked('hologram4DOverlay')) {
  getPersistentHudMod().then((mod) => {
    mod.initPersistentTerminalHUD(persistentHudContext);
    persistentHudMounted = true;
  }).catch(() => {});
}

socialInteractionManager.init({
  onPuffikViseme: (openness, speaking) => {
    if (miniCompanion && miniCompanion.setSpeechViseme) {
      miniCompanion.setSpeechViseme(openness, speaking);
    }
  },
  onPuffikGaze: (worldVec) => {
    if (miniCompanion && miniCompanion.setGazeTarget) {
      miniCompanion.setGazeTarget(worldVec);
    }
  },
  onPuffikReaction: (kind) => {
    if (!miniCompanion) return;
    if (kind === 'greeting_hop') {
      miniCompanion.triggerSummonHop ? miniCompanion.triggerSummonHop() : miniCompanion.triggerBoop();
    } else if (kind === 'pirouette') {
      miniCompanion.triggerMiniPirouette();
    } else if (kind === 'mutual_greeting') {
      miniCompanion.triggerMutualGreeting?.();
    } else if (kind === 'playful_nudge') {
      miniCompanion.triggerPlayfulNudge?.();
    }
  },
  onNotification: (msg) => {
    if (hudHint) hudHint.textContent = msg;
  }
});

async function handleQuickAiTest() {
  const prompt = 'Przywitaj się krótko po polsku z Twórcą oraz niebieskim Puffikiem na hologramie 4D.';
  const hudMod = await getPersistentHudMod();
  if (localModelBridge.isReady()) {
    if (hudHint) hudHint.textContent = `Wysyłam test do lokalnego modelu (${localModelBridge.getShortModelName(localModelBridge.getActiveModelId())})…`;
    const res = await hudMod.runQuickTerminalPrompt(prompt);
    if (res?.replyText && hudHint) {
      hudHint.textContent = `AI (${localModelBridge.getShortModelName(localModelBridge.getActiveModelId())}): ${res.replyText.slice(0, 120)}`;
    }
    return res;
  }
  const res = await hudMod.runQuickTerminalPrompt(prompt);
  if (hudHint) {
    hudHint.textContent = 'Odpowiedział wbudowany rdzeń Ekotone (w zakładce „Model AI” możesz podłączyć WebGPU lub Ollamę / Microsoft Phi-4).';
  }
  return res;
}

const holoHudInitOptions = {
  companionActive: miniCompanion.isVisible(),
  companionFormationMode: miniCompanion.getStateSnapshot?.().formationMode || 'free',
  onNotification: (msg) => {
    if (hudHint) {
      hudHint.textContent = msg;
    }
  },
  onToggleCompanion: () => {
    const nextCount = publicReleasePolicy.toggleCreaturesCount();
    const next = nextCount === 2;
    miniCompanion.setVisible(next);
    if (next) {
      miniCompanion.triggerSummonHop();
    }
    ui.setCreaturesCount?.(nextCount);
    return next;
  },
  onSummonCompanion: () => {
    publicReleasePolicy.setCreaturesCount(2);
    miniCompanion.setVisible(true);
    miniCompanion.triggerSummonHop();
    ui.setCreaturesCount?.(2);
    return true;
  },
  onSpinCompanion: () => {
    publicReleasePolicy.setCreaturesCount(2);
    miniCompanion.setVisible(true);
    miniCompanion.triggerMiniPirouette();
    puffikSpeechEvolution.recordExperience('pirouette');
    if (voiceEngine.playCosmicChime) voiceEngine.playCosmicChime(1.42);
    if (hudHint) hudHint.textContent = 'Niebieski Puffik wykonał radosny podwójny piruet 3D!';
    return true;
  },
  onCycleFormation: () => {
    const mode = miniCompanion.cycleFormationMode();
    socialInteractionManager.markUserActivity('formation_cycle');
    return mode;
  },
  onCycleCompanionEyeMood: () => {
    publicReleasePolicy.setCreaturesCount(2);
    miniCompanion.setVisible(true);
    const nextMood = miniCompanion.cycleEyeMood();
    const info = miniCompanion.getEyeMoodInfo();
    if (hudHint) {
      hudHint.textContent = nextMood === 'auto'
        ? `Szafirowe oczy Puffika: tryb automatyczny (${info.label})`
        : `Szafirowe oczy Puffika ustawione na: ${info.label}`;
    }
    return nextMood;
  },
  onTestPuffikSpeech: () => {
    miniCompanion.setVisible(true);
    const line = puffikSpeechEvolution.getSampleLine();
    const snap = puffikSpeechEvolution.getSnapshot();
    miniCompanion.setGazeTarget(camera.position);
    if (voiceEngine.speakCompanion) {
      voiceEngine.speakCompanion(line, {
        playStageChime: true,
        onViseme: (openness, speaking) => miniCompanion.setSpeechViseme(openness, speaking),
        onComplete: () => miniCompanion.setGazeTarget(null)
      });
    }
    if (hudHint) {
      hudHint.textContent = `Puffik (${snap.code} · ${snap.title}): „${line}”`;
    }
  },
  onRewardPuffikSpeech: () => {
    miniCompanion.setVisible(true);
    const res = puffikSpeechEvolution.recordExperience('reward');
    miniCompanion.triggerMutualGreeting();
    if (voiceEngine.playCosmicChime) voiceEngine.playCosmicChime(1.25 + res.snapshot.level * 0.09);
    if (!res.promoted && hudHint) {
      hudHint.textContent = `Puffik zyskał +${res.awarded} XP mowy (${res.snapshot.speechXp} XP · ${res.snapshot.title})!`;
    }
  },
  onResetPuffikSpeech: () => {
    const snap = puffikSpeechEvolution.resetEvolution();
    if (hudHint) {
      hudHint.textContent = `Zresetowano ewolucję mowy Puffika do ${snap.code} (${snap.title}).`;
    }
  },
  onQuickAiTest: () => handleQuickAiTest(),
  onSelectMultiverseStage: (stageIdx) => {
    if (simState.environment !== 'multiverse') {
      applyEnvironmentPreset('multiverse');
    }
    const ep = envManager.setCosmicEpoch ? envManager.setCosmicEpoch(stageIdx) : envManager.advanceCosmicEpoch();
    if (ep?.keyLightCol) {
      simState.keyColor = ep.keyLightCol;
      updateLightingFromState();
    }
    if (ui?.setEpochLabel && ep?.name) ui.setEpochLabel(ep.name);
    if (ui?.syncUI) ui.syncUI();
    if (hudHint && ep?.name) {
      hudHint.textContent = `Mapa Światła Multiwersum · Stadium #${(ep.index ?? stageIdx) + 1}: ${ep.name}`;
    }
  },
  onAdvanceEpoch: () => {
    if (simState.environment !== 'multiverse') {
      applyEnvironmentPreset('multiverse');
    }
    const ep = envManager.advanceCosmicEpoch();
    if (ep?.keyLightCol) {
      simState.keyColor = ep.keyLightCol;
      updateLightingFromState();
    }
    if (ui?.setEpochLabel && ep?.name) ui.setEpochLabel(ep.name);
    if (ui?.syncUI) ui.syncUI();
    if (hudHint && ep?.name) {
      hudHint.textContent = `Kosmiczna epoka Multiwersum: ${ep.name}`;
    }
  },
  onAdjustLightAngle: (deltaDeg = 45) => {
    const nextRaw = (Number(simState.lightAngle) || 0) + (Number(deltaDeg) || 45);
    const wrapped = ((nextRaw + 180) % 360 + 360) % 360 - 180;
    simState.lightAngle = Math.round(wrapped);
    updateLightingFromState();
    if (ui?.syncUI) ui.syncUI();
  },
  onNodeDragStateChange: (isDragging) => {
    controls.enabled = !isDragging;
  },
  onNodeFusion: () => {
    boopShockwave = Math.max(boopShockwave, 0.85);
  }
};

if (publicReleasePolicy.isFeatureUnlocked('hologram4DOverlay')) {
  getHoloHudMod().then((mod) => {
    mod.initHolographicLoopHUD(holoHudInitOptions);
  }).catch(() => {});
}

socialInteractionManager.setEnabled(!publicReleasePolicy.isPublicLockActive());

publicReleasePolicy.subscribe((snap, reason) => {
  const wantTwo = snap.creaturesCount === 2;
  if (miniCompanion.isVisible() !== wantTwo) {
    miniCompanion.setVisible(wantTwo);
    if (wantTwo) miniCompanion.triggerSummonHop?.();
  }
  ui.setCreaturesCount?.(snap.creaturesCount);
  demoShowcase?.setCreaturesCount(snap.creaturesCount);

  if (snap.unlockedModules?.shopWarehouse) {
    ensureStoreModule().catch(() => {});
  }
  if (snap.unlockedModules?.aiTerminalBridge) {
    ensureTerminalModule().catch(() => {});
  }

  const wantHolo = publicReleasePolicy.isFeatureUnlocked('hologram4DOverlay');
  if (wantHolo) {
    getHoloHudMod().then((mod) => {
      if (!mod.holographicHUD.mounted) {
        mod.initHolographicLoopHUD({
          ...holoHudInitOptions,
          companionActive: miniCompanion.isVisible()
        });
      }
    }).catch(() => {});
  } else if (_holoHudMod?.holographicHUD?.mounted) {
    _holoHudMod.holographicHUD.dispose();
  }

  const wantPersistentHud =
    publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge') ||
    publicReleasePolicy.isFeatureUnlocked('hologram4DOverlay');
  if (wantPersistentHud && !persistentHudMounted) {
    getPersistentHudMod().then((mod) => {
      if (!persistentHudMounted) {
        mod.initPersistentTerminalHUD(persistentHudContext);
        persistentHudMounted = true;
      }
    }).catch(() => {});
  } else if (!wantPersistentHud && persistentHudMounted && _persistentHudMod) {
    _persistentHudMod.disposePersistentTerminalHUD();
    persistentHudMounted = false;
  }

  socialInteractionManager.setEnabled(!snap.publicLockActive);

  if (snap.publicLockActive) {
    document.getElementById('ekotone-personalization-modal')?.remove?.();
    document.getElementById('ekotone-security-inspector-modal')?.remove?.();
    document.getElementById('ekotone-interactive-guide-modal')?.remove?.();
  }

  if (reason === 'lockAll' && hudHint) {
    hudHint.textContent = getLang() === 'en'
      ? 'Public GitHub Edition locked: clean 3D simulator & 1/2 Creatures switcher active.'
      : 'Edycja Publiczna GitHub zablokowana: widoczny tylko czysty symulator 3D oraz przełącznik 1/2 stworków.';
  }
});

puffikSpeechEvolution.onPromote((snap) => {
  miniCompanion.setVisible(true);
  miniCompanion.triggerSpeechEvolutionCelebration();
  if (voiceEngine.playCosmicChime) {
    voiceEngine.playCosmicChime(1.36 + snap.level * 0.1);
  }
  if (hudHint) {
    hudHint.textContent = `Awans Ewolucji Mowy Puffika! Osiągnięto ${snap.code}: ${snap.title} (${snap.unlockedWords} słów).`;
  }
});

import('./ai/puffikSpeechMemory.js').then(({ puffikSpeechMemory }) => {
  puffikSpeechMemory.onFeedback(({ verdict, snapshot }) => {
    if (!miniCompanion) return;
    miniCompanion.setVisible(true);
    miniCompanion.triggerSpeechMemoryReaction(verdict);
    if (voiceEngine.playCosmicChime) {
      voiceEngine.playCosmicChime(verdict === 'accurate' ? 1.44 : 1.12);
    }
    if (hudHint) {
      hudHint.textContent = verdict === 'accurate'
        ? `Puffik zapamiętał trafną intencję! Ton: ${snapshot.tone.label} (${Math.round(snapshot.weights.intentAlignment * 100)}%).`
        : `Puffik przeliczył wagi mowy: tryb „${snapshot.tone.label}” (Precyzja ${Math.round(snapshot.weights.articulationPrecision * 100)}%).`;
    }
  });
}).catch(() => {});

// Synchronizacja bazy wiedzy z modułem Emocjonalnego Rezonansu Mapy Świadomości
polishKnowledgeEngine.seedPromise.then(async () => {
  try {
    const [facts, enc, lex] = await Promise.all([
      ekotoneMemoryDB.getAllSemanticFacts(60),
      ekotoneMemoryDB.getAllEncyclopediaEntries(50),
      ekotoneMemoryDB.getAllCustomLexiconTerms(30)
    ]);
    if (voiceEngine.syncConsciousnessKnowledgeNodes) {
      voiceEngine.syncConsciousnessKnowledgeNodes({
        semanticFacts: facts,
        encyclopedia: enc,
        dictionary: lex
      });
    }
    if (voiceEngine.evaluateWakeupChanges) {
      voiceEngine.evaluateWakeupChanges({ delayMs: 2600 });
    }
  } catch {}
}).catch(() => {});

if (!singleFeatureQuantumDemo) {
  // Inicjalizacja PWA & Instalatora Android
  initPWAInstallManager();

  // Inicjalizacja automatycznego zanikania interfejsu (Auto-Fade UI)
  initUIAutoFadeManager();
}

function capturePostcardPNG() {
  try {
    // Synchroniczny render tuż przed zrzutem (bez preserveDrawingBuffer: true)
    renderer.render(scene, camera);
    const glCanvas = renderer.domElement;
    const width = Math.max(800, glCanvas.width || window.innerWidth);
    const height = Math.max(480, glCanvas.height || window.innerHeight);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    // Tło dopasowane do sceny (z obsługą wideo AR jeśli aktywne)
    const arVideo = container.querySelector('video');
    if (simState.environment === 'ar' && arVideo && arVideo.readyState >= 2) {
      ctx.drawImage(arVideo, 0, 0, width, height);
    } else {
      const grad = ctx.createRadialGradient(width * 0.5, height * 0.38, width * 0.04, width * 0.5, height * 0.5, width * 0.72);
      grad.addColorStop(0, '#20183a');
      grad.addColorStop(0.6, '#110d20');
      grad.addColorStop(1, '#07060f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(glCanvas, 0, 0, width, height);

    // Pasek podpisu pamiątkowej pocztówki 3D
    const barH = Math.max(54, Math.round(height * 0.082));
    ctx.fillStyle = 'rgba(9, 12, 24, 0.78)';
    ctx.fillRect(0, height - barH, width, barH);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(0, height - barH, width, 1);

    const dateStr = new Date().toISOString().slice(0, 10);
    const titleSize = Math.max(15, Math.round(barH * 0.34));
    const subSize = Math.max(11, Math.round(barH * 0.24));
    const lang = getLang();

    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 ${titleSize}px "Google Sans", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `Ekotone 3D · ${getEnvDisplayName(simState.environment || 'studio', lang)}`,
      Math.round(width * 0.03),
      height - barH * 0.56
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 ${subSize}px "JetBrains Mono", monospace`;
    const creatureLabel = publicReleasePolicy.getCreaturesCount() === 2
      ? t('navCreatureTwo', lang)
      : t('navCreatureOne', lang);
    ctx.fillText(
      `${creatureLabel} · ${simState.gpuFurEnabled ? 'WebGPU' : 'WebGL'} · ${dateStr}`,
      Math.round(width * 0.03),
      height - barH * 0.24
    );

    const dataUrl = outCanvas.toDataURL('image/png');
    const filename = `${t('postcardFilePrefix', lang)}-${dateStr}.png`;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 800);

    demoShowcase?.showPostcardToast(dataUrl, filename);
    if (hudHint) {
      hudHint.textContent = `${t('hudPostcardSaved', lang)}${filename}`;
    }
  } catch {
    if (hudHint) {
      hudHint.textContent = t('hudPostcardFail');
    }
  }
}

const demoShowcase = initDemoShowcase({
  autoOpenWelcome: !singleFeatureQuantumDemo,
  initialSleeping: creature.isSleeping(),
  initialCreaturesCount: publicReleasePolicy.getCreaturesCount(),
  initialEnvironment: simState.environment,
  initialHairstyle: simState.hairstyle,
  initialPlasmaMode: simState.plasmaMode,
  onJoy: () => {
    creature.triggerBoop();
    boopShockwave = 1.0;
    neuroVoiceTelemetry.recordPhysicsStimulus('pet', { velocity: 1.2 });
    if (miniCompanion.isVisible()) {
      miniCompanion.triggerMutualGreeting?.();
    }
    if (hudHint) hudHint.textContent = t('hudJoy');
  },
  onSalto: () => {
    const starPos = (cosmicCompanion && cosmicCompanion.getCorePosition) ? cosmicCompanion.getCorePosition() : null;
    creature.triggerSalto('frontflip', starPos, () => {
      boopShockwave = 1.0;
    });
    neuroVoiceTelemetry.recordPhysicsStimulus('salto', { saltoType: 'frontflip' });
    if (miniCompanion.isVisible()) {
      miniCompanion.triggerMiniPirouette?.();
    }
    if (hudHint) hudHint.textContent = t('hudSalto');
  },
  onToggleSleep: (sleep) => {
    const isSleep = Boolean(sleep);
    creature.setSleepMode(isSleep);
    envManager.setSleepMode(isSleep);
    furSystem.setSleepDim(isSleep ? 1.0 : 0.0);
    ui.setSleepModeActive(isSleep);
    neuroVoiceTelemetry.recordPhysicsStimulus('sleep', { sleep: isSleep });
    if (hudHint) {
      hudHint.textContent = isSleep ? t('hudSleepOn') : t('hudSleepOff');
    }
  },
  onWave: () => {
    boopShockwave = 1.35;
    simState.windStrength = 2.1;
    furSystem.sharedUniforms.uWindStrength.value = 2.1;
    syncMiniCompanionLighting();
    creature.triggerBoop();
    neuroVoiceTelemetry.recordPhysicsStimulus('wave', { velocity: 2.1 });
    if (miniCompanion.isVisible()) {
      miniCompanion.triggerSummonHop?.();
    }
    setTimeout(() => {
      simState.windStrength = 0.95;
      furSystem.sharedUniforms.uWindStrength.value = 0.95;
      syncMiniCompanionLighting();
    }, 1400);
    if (hudHint) hudHint.textContent = t('hudWave');
  },
  onToggleCreatures: () => {
    const nextCount = publicReleasePolicy.toggleCreaturesCount();
    const twoCreatures = nextCount === 2;
    miniCompanion.setVisible(twoCreatures);
    if (twoCreatures) miniCompanion.triggerSummonHop?.();
    ui.setCreaturesCount?.(nextCount);
    demoShowcase?.setCreaturesCount(nextCount);
    neuroVoiceTelemetry.recordPhysicsStimulus('creature_toggle', { count: nextCount });
    if (hudHint) {
      hudHint.textContent = twoCreatures ? t('hudTwoCreatures') : t('hudOneCreature');
    }
  },
  onSetCreaturesCount: (count) => {
    const nextCount = publicReleasePolicy.setCreaturesCount(count);
    const twoCreatures = nextCount === 2;
    miniCompanion.setVisible(twoCreatures);
    if (twoCreatures) miniCompanion.triggerSummonHop?.();
    ui.setCreaturesCount?.(nextCount);
    demoShowcase?.setCreaturesCount(nextCount);
  },
  onSelectAR: () => {
    applyEnvironmentPreset('ar');
    ui.syncUI();
  },
  onSelectEnvironment: (envId) => {
    const SAFE_DEMO_ENVS = new Set(['studio', 'multiverse', 'meadow', 'highrise']);
    if (!SAFE_DEMO_ENVS.has(envId)) return;
    applyEnvironmentPreset(envId);
    ui.setActiveEnvironment?.(envId);
    ui.syncUI();
  },
  onTrick: (trickId) => {
    const allowed = new Set(['frontflip', 'corkscrew', 'starDance']);
    const saltoType = allowed.has(trickId) ? trickId : 'frontflip';
    const starPos = (cosmicCompanion && cosmicCompanion.getCorePosition) ? cosmicCompanion.getCorePosition() : null;
    creature.triggerSalto(saltoType, starPos, () => {
      boopShockwave = 1.0;
      if (saltoType === 'starDance' && cosmicCompanion && cosmicCompanion.triggerCosmicDance) {
        cosmicCompanion.triggerCosmicDance();
      }
    });
    neuroVoiceTelemetry.recordPhysicsStimulus('gravity', { velocity: 1.25 });
    if (miniCompanion.isVisible()) {
      miniCompanion.triggerMiniPirouette?.();
    }
  },
  onSelectHairstyle: (styleId) => {
    const safeId = Math.max(0, Math.min(3, Number(styleId) || 0));
    simState.hairstyle = safeId;
    furSystem.setHairstyle(safeId);
    ui.setHairstyleActive?.(safeId);
  },
  onTogglePlasma: (active) => {
    const next = Boolean(active);
    simState.plasmaMode = next;
    furSystem.setPlasmaMode(next);
    ui.setPlasmaModeActive?.(next);
  },
  onResetCamera: () => {
    applyCameraFramingForEnvironment(simState.environment);
  },
  onOpenCommercePortal: (tab) => {
    openCommercePortalLazy({ initialTab: tab || 'owner_setup' });
  },
  onOpenNeuroVoice: () => {
    openNeuroVoiceMonitorModal('foundation');
  },
  onOpenSynapsesLab: () => {
    openNeuroVoiceMonitorModal('synapses');
  },
  onToggleNeuroHud: () => {
    toggleNeuroVoiceCompactHUD();
  },
  onToggleSynapsesFloat: () => {
    return toggleSynapticFloatingWindow(undefined, {
      onGravityChange: (g) => gpuPhysics.setGravity?.(g),
      onOpenLab: () => openNeuroVoiceMonitorModal('synapses')
    });
  },
  onCapturePostcard: () => {
    capturePostcardPNG();
  },
  onCinemaModeChange: (active) => {
    if (!active) {
      uiAutoFadeManager.revealUI();
    }
  }
});

let tapToPlaceEnabled = true;

envManager.onARStatusChange((statusText, isLive) => {
  ui.setARStatus(statusText, isLive);
});

envManager.onPlaneDetected((planeInfo) => {
  ui.setARPlaneStatus(
    planeInfo.surfaceType,
    planeInfo.planeY,
    planeInfo.confidence,
    planeInfo.featureCount
  );
});

envManager.onLightEstimated((lightInfo) => {
  if (simState.environment !== 'ar') return;
  if (!lightInfo.isManualReset && !envManager.isLightEstimationEnabled()) return;
  simState.keyColor = lightInfo.keyColor;
  simState.lightAngle = lightInfo.lightAngle;
  simState.lightIntensity = lightInfo.lightIntensity;
  simState.rimIntensity = lightInfo.rimIntensity;
  updateLightingFromState();
  ui.setARLightStatus(lightInfo);
});

// 6. Interactive 3D Pointer Raycasting for Petting, Combing & Booping
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2(0, 0);
const pointerLocalPos = new THREE.Vector3(0, 0, 2);
const prevPointerLocalPos = new THREE.Vector3(0, 0, 2);
const pointerVelocity = new THREE.Vector3(0, 0, 0);
let isPointerOverCreature = false;
let isPointerOverCompanion = false;
let pointerDownPos = { x: 0, y: 0 };
let boopShockwave = 0.0;
let touchSensitivity = Number(personalizationManager.get('physics', 'touchSensitivity')) || 1.0;
let lastNeuroPetTime = 0;
let lastConfidencePetTime = 0;
let lastVoiceModulePetTime = 0;

function isEventOnUIOverlay(e) {
  if (document.body?.classList.contains('orbital-node-dragging')) {
    return true;
  }
  return Boolean(
    e.target &&
    typeof e.target.closest === 'function' &&
    (e.target.closest('#ui-root') ||
      e.target.closest('#page-nav') ||
      e.target.closest('#scene-nav') ||
      e.target.closest('#mobile-controls-btn') ||
      e.target.closest('#mobile-floating-bar') ||
      e.target.closest('#mobile-sheet-backdrop') ||
      e.target.closest('#demo-pose-dock') ||
      e.target.closest('#demo-btn-owner-portal') ||
      e.target.closest('#demo-play-tray') ||
      e.target.closest('#demo-welcome-card') ||
      e.target.closest('#cinema-exit-pill') ||
      e.target.closest('#postcard-toast') ||
      e.target.closest('#ekotone-speech-bubble-3d') ||
      e.target.closest('#ekotone-persistent-hud') ||
      e.target.closest('#ekotone-holo-loop-deck') ||
      e.target.closest('#ekotone-universe-atlas') ||
      e.target.closest('#ekotone-interactive-guide-modal') ||
      e.target.closest('#ekotone-security-inspector-modal') ||
      e.target.closest('#ekotone-personalization-modal') ||
      e.target.closest('#ekotone-release-gate-modal') ||
      e.target.closest('#ekotone-commerce-portal-modal') ||
      e.target.closest('#ekotone-voice-studio-modal') ||
      e.target.closest('#ekotone-neuro-voice-modal') ||
      e.target.closest('#ekotone-neuro-voice-compact-hud') ||
      e.target.closest('#ekotone-synaptic-floating-window') ||
      e.target.closest('#ekotone-quantum-lab-modal') ||
      e.target.closest('#ekotone-quantum-fur-hud') ||
      e.target.closest('#ekotone-shortcuts-modal'))
  );
}

const _holoWorldCursor = new THREE.Vector3(0, 0, 0);
const _holoPlaneNormal = new THREE.Vector3(0, 0, 1);
const _holoFocusPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _companionGroundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.52);
const _companionDragHit = new THREE.Vector3(2.55, -0.52, 0.55);
const _creatureProjVec = new THREE.Vector3(0, 0, 0);
const _headProjVec = new THREE.Vector3(0, 0, 0);
const _companionProjVec = new THREE.Vector3(0, 0, 0);
const _companionHitLocal = new THREE.Vector3(0, 0, 1);
const _prevCompanionHitLocal = new THREE.Vector3(0, 0, 1);
const _creatureFaceObj = creature?.root?.getObjectByName ? creature.root.getObjectByName('FacialFeatures') : null;
let isDraggingCompanion = false;
let lastCompanionUpTime = 0;

window.addEventListener('pointermove', (e) => {
  pointerNDC.x = (e.clientX / window.innerWidth) * 2.0 - 1.0;
  pointerNDC.y = -(e.clientY / window.innerHeight) * 2.0 + 1.0;

  if (isEventOnUIOverlay(e) && !isDraggingCompanion) {
    isPointerOverCreature = false;
    isPointerOverCompanion = false;
    miniCompanion.setPointerInteraction(false);
    return;
  }

  raycaster.setFromCamera(pointerNDC, camera);

  // Bezpośrednie przesuwanie Puffika dłonią/kursorem w przestrzeni 3D
  if (isDraggingCompanion && miniCompanion.isVisible()) {
    const cScale = Math.max(0.15, creature.root.scale?.x || 1.0);
    const planeY = creature.root.position.y - 0.50 * cScale;
    _companionGroundPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
    if (raycaster.ray.intersectPlane(_companionGroundPlane, _companionDragHit)) {
      miniCompanion.updateGrabPosition(_companionDragHit);
      _holoWorldCursor.copy(_companionDragHit);
    }
    container.style.cursor = 'grabbing';
    socialInteractionManager.markUserActivity('drag_puffik');
    return;
  }

  const rayTargets = miniCompanion.isVisible()
    ? [creature.bodyMesh, miniCompanion.getHitMesh()]
    : [creature.bodyMesh];
  const hits = raycaster.intersectObjects(rayTargets, false);
  const topHit = hits[0] || null;
  const hitCompanion = Boolean(topHit && topHit.object === miniCompanion.getHitMesh());

  if (topHit && hitCompanion) {
    if (isPointerOverCreature) {
      isPointerOverCreature = false;
    }
    _holoWorldCursor.copy(topHit.point);
    _prevCompanionHitLocal.copy(_companionHitLocal);
    _companionHitLocal.copy(topHit.point);
    miniCompanion.root.worldToLocal(_companionHitLocal);
    const compDrag = isPointerOverCompanion
      ? _companionHitLocal.distanceTo(_prevCompanionHitLocal) * 24.0 * touchSensitivity
      : 0.4 * touchSensitivity;
    miniCompanion.setPointerInteraction(true, _companionHitLocal);
    miniCompanion.triggerPetting(Math.min(1.5, compDrag));
    puffikSpeechEvolution.recordExperience('pet');
    voiceEngine.startPurr();
    socialInteractionManager.markUserActivity('pet_puffik');
    const nowPetComp = performance.now();
    if (nowPetComp - lastNeuroPetTime >= 2500) {
      lastNeuroPetTime = nowPetComp;
      voiceEngine.learnFromInteraction({
        type: 'petting',
        intensity: Math.min(1.1, Math.max(0.4, compDrag * 0.45))
      });
    }
    isPointerOverCompanion = true;
    container.style.cursor = 'pointer';
    if (simState.environment === 'ar') {
      envManager.updateARCursor(pointerNDC.x, pointerNDC.y, false);
    }
  } else if (topHit) {
    if (isPointerOverCompanion) {
      isPointerOverCompanion = false;
      miniCompanion.setPointerInteraction(false);
    }
    _holoWorldCursor.copy(topHit.point);
    prevPointerLocalPos.copy(pointerLocalPos);
    pointerLocalPos.copy(topHit.point);
    creature.root.worldToLocal(pointerLocalPos);
    socialInteractionManager.markUserActivity('pet_ekotone');

    if (isPointerOverCreature) {
      pointerVelocity.subVectors(pointerLocalPos, prevPointerLocalPos).multiplyScalar(32.0 * touchSensitivity);
      const velLen = pointerVelocity.length();
      creature.triggerPetting(velLen);
      voiceEngine.startPurr();
      recordSimulationInteraction({
        type: 'petting',
        details: { velocity: parseFloat(velLen.toFixed(2)) }
      });
      const nowPet = performance.now();
      if (nowPet - lastVoiceModulePetTime >= 750) {
        lastVoiceModulePetTime = nowPet;
        ekotoneVoiceModule.recordInteraction('pet', { velocity: velLen });
        neuroVoiceTelemetry.recordPhysicsStimulus('pet', { velocity: velLen });
      }
      if (nowPet - lastConfidencePetTime >= 850) {
        lastConfidencePetTime = nowPet;
        if (voiceEngine.registerConfidencePulse) {
          voiceEngine.registerConfidencePulse(0.28);
        }
      }
      if (nowPet - lastNeuroPetTime >= 2500) {
        lastNeuroPetTime = nowPet;
        voiceEngine.learnFromInteraction({
          type: 'petting',
          intensity: Math.min(1.5, Math.max(0.45, velLen * 0.35))
        });
      }
      if (!window._ekotoneLastExpPetTime || nowPet - window._ekotoneLastExpPetTime >= 12000) {
        window._ekotoneLastExpPetTime = nowPet;
        if (voiceEngine.recordExperience) {
          voiceEngine.recordExperience({
            type: 'petting',
            category: 'simulation',
            triggerText: `Głaskanie futra 3D (prędkość ${velLen.toFixed(2)})`,
            decisionSummary: 'Aktywowano bio-mruczenie 38 Hz i podniesiono rezonans więzi.',
            rationale: 'Płynny dotyk futra 3D wzmacnia relację oraz priorytet empatii.',
            domain: 'Interakcja Dotykowa 3D',
            outcomeQuality: 0.85,
            vitalitySnapshot: vitalityEngine.getSnapshot()
          });
        }
      }
    } else {
      creature.triggerPetting(0.35 * touchSensitivity);
      voiceEngine.startPurr();
      recordSimulationInteraction({
        type: 'petting',
        details: { velocity: Number((0.35 * touchSensitivity).toFixed(2)) }
      });
    }
    isPointerOverCreature = true;
    container.style.cursor = 'pointer';
    if (simState.environment === 'ar') {
      envManager.updateARCursor(pointerNDC.x, pointerNDC.y, false);
    }
  } else {
    if (isPointerOverCreature || isPointerOverCompanion) {
      voiceEngine.stopPurr();
    }
    isPointerOverCreature = false;
    isPointerOverCompanion = false;
    miniCompanion.setPointerInteraction(false);
    pointerVelocity.multiplyScalar(0.5);
    container.style.cursor = 'grab';
    camera.getWorldDirection(_holoPlaneNormal).negate();
    _holoFocusPlane.setFromNormalAndCoplanarPoint(_holoPlaneNormal, controls.target);
    raycaster.ray.intersectPlane(_holoFocusPlane, _holoWorldCursor);

    // Prowadzenie ręką (Hand-Guide): w formacji "Dłoń" lub przy Alt/Shift kursor kieruje Puffikiem w 3D
    if (miniCompanion.isVisible()) {
      const compSnap = miniCompanion.getStateSnapshot();
      const wantHandGuide = compSnap.formationMode === 'hand_guide' || e.shiftKey;
      if (wantHandGuide) {
        const cScale = Math.max(0.15, creature.root.scale?.x || 1.0);
        const planeY = creature.root.position.y - 0.50 * cScale;
        _companionGroundPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
        if (raycaster.ray.intersectPlane(_companionGroundPlane, _companionDragHit)) {
          miniCompanion.setHandGuideTarget(_companionDragHit, true);
          puffikSpeechEvolution.recordExperience('hand_guide');
          _holoWorldCursor.copy(_companionDragHit);
        }
      }
    }

    if (simState.environment === 'ar' && tapToPlaceEnabled) {
      envManager.updateARCursor(pointerNDC.x, pointerNDC.y, true);
    }
  }
});

window.addEventListener('pointerdown', (e) => {
  pointerDownPos.x = e.clientX;
  pointerDownPos.y = e.clientY;
  if (isEventOnUIOverlay(e)) {
    return;
  }
  socialInteractionManager.markUserActivity('pointerdown');
  if (isPointerOverCompanion && miniCompanion.isVisible()) {
    controls.enabled = false;
    isDraggingCompanion = true;
    miniCompanion.setGrabbed(true, _holoWorldCursor);
    voiceEngine.startPurr();
    return;
  }
  if (isPointerOverCreature) {
    controls.enabled = false;
    voiceEngine.startPurr();
  }
});

let lastPointerUpTime = 0;

window.addEventListener('pointerup', (e) => {
  controls.enabled = true;
  voiceEngine.stopPurr();
  const wasDraggingComp = isDraggingCompanion;
  if (isDraggingCompanion) {
    isDraggingCompanion = false;
    miniCompanion.setGrabbed(false);
  }
  const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (wasDraggingComp && moveDist >= 6) {
    socialInteractionManager.notifyStateEvent('hand_steer_complete');
    if (hudHint) {
      hudHint.textContent = 'Puffik przemieszczony Twoją ręką w przestrzeni 3D (z zachowaniem bariery separacji).';
    }
    return;
  }
  if (moveDist < 6) {
    if (isEventOnUIOverlay(e)) {
      return;
    }
    if (isPointerOverCompanion) {
      const nowC = performance.now();
      const isDouble = nowC - lastCompanionUpTime < 340;
      lastCompanionUpTime = isDouble ? 0 : nowC;
      if (quantumController.isFurSimulationActive()) {
        triggerSceneQuantumCollapse('Puffik');
        if (singleFeatureQuantumDemo) {
          if (isDouble) {
            miniCompanion.triggerMiniPirouette?.();
          } else {
            miniCompanion.triggerBoop?.();
          }
          boopShockwave = Math.max(boopShockwave, 0.72);
          return;
        }
      } else {
        if (isDouble) {
          miniCompanion.triggerMiniPirouette();
          puffikSpeechEvolution.recordExperience('pirouette');
        } else {
          miniCompanion.triggerBoop();
          puffikSpeechEvolution.recordExperience('boop');
        }
        boopShockwave = Math.max(boopShockwave, 0.72);
      }
      miniCompanion.getWorldCenter(_companionProjVec);
      _companionProjVec.project(camera);
      const compDx = _companionProjVec.x - _headProjVec.x;
      const compDy = _companionProjVec.y - _headProjVec.y;
      if (voiceEngine.triggerSpatialVoiceShift) {
        voiceEngine.triggerSpatialVoiceShift({
          offsetX: compDx * (window.innerWidth * 0.42),
          offsetY: -compDy * (window.innerHeight * 0.42),
          nodeTitle: 'Puffik (Przyjaciel 3D)',
          categoryLabel: 'Mały Włochacz',
          triggerKind: 'focus',
          phoneticPoints: 24
        });
      }
      voiceEngine.learnFromInteraction({
        type: 'boop',
        intensity: isDouble ? 1.0 : 0.78
      });
      if (hudHint) {
        hudHint.textContent = isDouble
          ? 'Puffik: Podwójny piruet radości z dala od Ekotone!'
          : 'Puffik: Radosny podskok, obrót i furkot ogonka! (Przeciągnij, aby przesunąć go dłonią)';
      }
      return;
    }
    if (isPointerOverCreature) {
      const now = performance.now();
      if (now - lastPointerUpTime < 340) {
        // Double-tap on creature -> Acrobatic Salto!
        const starPos = (cosmicCompanion && cosmicCompanion.isVisible && cosmicCompanion.isVisible()) ? cosmicCompanion.getCorePosition() : null;
        const saltoType = (simState.environment === 'multiverse' && starPos) ? 'starDance' : (Math.random() > 0.5 ? 'frontflip' : 'corkscrew');
        ekotoneVoiceModule.recordInteraction('salto', { saltoType });
        creature.triggerSalto(saltoType, starPos, () => {
          boopShockwave = 1.0;
          if (saltoType === 'starDance' && cosmicCompanion && cosmicCompanion.triggerCosmicDance) {
            cosmicCompanion.triggerCosmicDance();
          }
        });
        recordSimulationInteraction({
          type: 'salto',
          details: { saltoType }
        });
        voiceEngine.learnFromInteraction({
          type: 'salto',
          intensity: 1.15
        });
        if (voiceEngine.recordExperience) {
          voiceEngine.recordExperience({
            type: 'salto',
            category: 'simulation',
            triggerText: `Podwójne dotknięcie: Salto 360° (${saltoType})`,
            decisionSummary: `Wykonano akrobację ${saltoType} z kosmicznym odbiciem futra.`,
            rationale: 'Ruch akrobatyczny wzmacnia priorytet żywiołowości 3D oraz inicjatywy.',
            domain: 'Akrobacja 3D',
            outcomeQuality: 0.92,
            vitalitySnapshot: vitalityEngine.getSnapshot()
          });
        }
        if (hudHint) {
          hudHint.textContent = `Double-Tap: ${saltoType === 'starDance' ? '⭐ Gwiezdny Taniec z Gwiazdą!' : '🤸‍♂️ Salto 360°!'}`;
        }
        lastPointerUpTime = 0;
        return;
      }
      lastPointerUpTime = now;
      if (quantumController.isFurSimulationActive()) {
        triggerSceneQuantumCollapse('Ekotone');
        if (singleFeatureQuantumDemo) {
          creature.triggerBoop();
          boopShockwave = Math.min(1.6, 1.0 * touchSensitivity);
          return;
        }
      } else {
        creature.triggerBoop();
        boopShockwave = Math.min(1.6, 1.0 * touchSensitivity);
      }
      ekotoneVoiceModule.recordInteraction('pet', { velocity: 1.2 });
      neuroVoiceTelemetry.recordPhysicsStimulus('pet', { velocity: 1.2 });
      if (!ekotoneVoiceModule.isSpeaking) {
        ekotoneVoiceModule.generateSpeechUtterance({ reason: 'kliknięcie stworka (boop)', category: 'pet' })
          .then((text) => {
            if (text) ekotoneVoiceModule.speak(text);
          })
          .catch(() => {});
      }
      recordSimulationInteraction({
        type: 'boop',
        details: { shockwave: boopShockwave }
      });
      voiceEngine.learnFromInteraction({
        type: 'boop',
        intensity: Math.min(1.4, touchSensitivity)
      });
      if (voiceEngine.recordExperience) {
        voiceEngine.recordExperience({
          type: 'boop',
          category: 'simulation',
          triggerText: 'Kliknięcie / Boop postaci 3D',
          decisionSummary: 'Wyzwolono impuls fali uderzeniowej i radosny skok mimiczny.',
          rationale: 'Krótka interakcja dotykowa podnosi witalność i aktywność zabawy.',
          domain: 'Interakcja Dotykowa 3D',
          outcomeQuality: 0.82,
          vitalitySnapshot: vitalityEngine.getSnapshot()
        });
      }
    } else if (miniCompanion.isVisible() && miniCompanion.getStateSnapshot().formationMode === 'hand_guide') {
      const cScale = Math.max(0.15, creature.root.scale?.x || 1.0);
      const planeY = creature.root.position.y - 0.50 * cScale;
      _companionGroundPlane.set(new THREE.Vector3(0, 1, 0), -planeY);
      raycaster.setFromCamera(pointerNDC, camera);
      if (raycaster.ray.intersectPlane(_companionGroundPlane, _companionDragHit)) {
        miniCompanion.setHandGuideTarget(_companionDragHit, true);
      }
    } else if (simState.environment === 'ar' && tapToPlaceEnabled) {
      const planeHit = envManager.estimatePlaneAt(pointerNDC.x, pointerNDC.y);
      if (planeHit && planeHit.point) {
        pointerNDC.set(0, 0);
        creature.placeAt(planeHit.point, planeHit.normal, true, camera.position);
        envManager.triggerPlacementPulse(planeHit.point);
        if (hudHint) {
          hudHint.textContent = `Ustawiono Ekotone na: ${planeHit.surfaceType} · Głębia: ${planeHit.depth.toFixed(2)}m (${Math.round(planeHit.confidence * 100)}% pewności)`;
        }
      }
    }
  }
});

// Mobile, Software Rasterizer (SwiftShader/llvmpipe) & Older Smartphone Detection
const isMobileDevice =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
  (window.innerWidth <= 820 && (window.devicePixelRatio || 1) >= 2);

let isSoftwareRenderer = false;
try {
  const gl = renderer.getContext();
  const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
  const glRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER);
  isSoftwareRenderer = /SwiftShader|llvmpipe|Software|Mesa OffScreen/i.test(String(glRenderer || ''));
} catch {}

let performanceMode = isMobileDevice || isSoftwareRenderer; // Enabled by default on mobile/software GPU for instantaneous 60 FPS
let targetDPR = isSoftwareRenderer ? 0.5 : (isMobileDevice ? 1.0 : Math.min(window.devicePixelRatio || 1, 2));
let currentDPR = targetDPR;
renderer.setPixelRatio(currentDPR);
if (isSoftwareRenderer) {
  renderer.shadowMap.enabled = false;
  renderer.shadowMap.autoUpdate = false;
  document.body.classList.add('gpu-glass-safe');
}

let isRecordMode = false;
let autoFPSGuard = true; // Always protect 60 FPS automatically
let lowFpsFrames = 0;
let highFpsFrames = 0;

if (performanceMode) {
  furSystem.setPerformanceMode(true);
  miniCompanion.setPerformanceMode(true);
  ui.setPerformanceModeActive(true);
}

// Kontekst personalizacji rejestrowany jest leniwie przy pierwszym otwarciu okna personalizacji

function applyPersonalizationSetting(section, key, value) {
  const u = furSystem.sharedUniforms;
  if (section === 'appearance') {
    if (key === 'breedId') {
      const breed = applyBreed(value, {
        creature,
        furSystem,
        voiceEngine,
        onNotification: (msg) => {
          if (hudHint) hudHint.textContent = msg;
        }
      });
      if (breed) {
        simState.baseColor = breed.rootColor;
        simState.tipColor = breed.tipColor;
        simState.roughness = breed.roughness;
        simState.plasmaMode = breed.plasmaMode;
        simState.hairstyle = breed.hairstyle;
        u.uBaseColor.value.set(breed.rootColor);
        u.uTipColor.value.set(breed.tipColor);
        ui.setPlasmaModeActive(breed.plasmaMode);
        ui.setHairstyleActive(breed.hairstyle);
        ui.syncUI();
      }
    } else if (key === 'furLength') {
      simState.furLength = value;
      u.uFurLength.value = value;
      ui.syncUI();
    } else if (key === 'furDensity') {
      simState.furDensity = value;
      furSystem.updateDensity(value);
      ui.syncUI();
    } else if (key === 'clumping') {
      simState.clumping = value;
      u.uClumping.value = value;
      ui.syncUI();
    } else if (key === 'curliness') {
      simState.curliness = value;
      u.uCurliness.value = value;
      ui.syncUI();
    } else if (key === 'roughness') {
      simState.roughness = value;
      u.uRoughness.value = value;
      ui.syncUI();
    } else if (key === 'specular') {
      simState.specular = value;
      u.uSpecular.value = value;
      ui.syncUI();
    } else if (key === 'baseColor') {
      simState.baseColor = value;
      u.uBaseColor.value.set(value);
      creature.skinMaterial.color.set(value).multiplyScalar(0.55);
      ui.syncUI();
    } else if (key === 'tipColor') {
      simState.tipColor = value;
      u.uTipColor.value.set(value);
      ui.syncUI();
    } else if (key === 'plasmaMode') {
      simState.plasmaMode = Boolean(value);
      furSystem.setPlasmaMode(simState.plasmaMode);
      ui.setPlasmaModeActive(simState.plasmaMode);
      demoShowcase?.setPlasmaMode(simState.plasmaMode);
    } else if (key === 'hairstyle') {
      simState.hairstyle = Number(value) || 0;
      furSystem.setHairstyle(simState.hairstyle);
      ui.setHairstyleActive(simState.hairstyle);
      demoShowcase?.setActiveHairstyle(simState.hairstyle);
    }
  } else if (section === 'physics') {
    if (key === 'windStrength') {
      simState.windStrength = value;
      u.uWindStrength.value = value;
      syncMiniCompanionLighting();
      ui.syncUI();
    } else if (key === 'touchSensitivity') {
      touchSensitivity = Number(value) || 1.0;
    } else if (key === 'smileJoy') {
      simState.smileJoy = value;
      creature.setSmileJoy(value);
    } else if (key === 'smileLiveliness') {
      simState.smileLiveliness = value;
      creature.setSmileLiveliness(value);
    } else if (key === 'expressionPreset') {
      simState.expressionPreset = value;
      creature.setExpressionPreset(value);
    } else if (key === 'gpuFurEnabled') {
      const enabled = Boolean(value);
      simState.gpuFurEnabled = enabled;
      furSystem.setGPUFurEnabled(enabled);
      ui.setGPUFurEnabled(enabled);
    } else if (key === 'performanceMode') {
      performanceMode = Boolean(value);
      furSystem.setPerformanceMode(performanceMode);
      miniCompanion.setPerformanceMode(performanceMode);
      currentDPR = performanceMode ? 1.0 : targetDPR;
      renderer.setPixelRatio(currentDPR);
      ui.setPerformanceModeActive(performanceMode);
    } else if (key === 'autoFPSGuard') {
      autoFPSGuard = Boolean(value);
    } else if (key === 'dprMode') {
      targetDPR = value === '1x' ? 1.0 : (value === '1.5x' ? 1.5 : Math.min(window.devicePixelRatio || 1, 2));
      currentDPR = performanceMode ? 1.0 : targetDPR;
      renderer.setPixelRatio(currentDPR);
    } else if (key === 'companionVisible') {
      if (cosmicCompanion && typeof cosmicCompanion.setVisible === 'function') {
        cosmicCompanion.setVisible(Boolean(value));
      }
    } else if (key === 'sleepMode') {
      const isSleep = Boolean(value);
      creature.setSleepMode(isSleep);
      envManager.setSleepMode(isSleep);
      furSystem.setSleepDim(isSleep ? 1.0 : 0.0);
      ui.setSleepModeActive(isSleep);
    }
  } else if (section === 'environment') {
    if (key === 'sceneId') {
      applyEnvironmentPreset(value);
      ui.syncUI();
    } else if (key === 'keyColor') {
      simState.keyColor = value;
      updateLightingFromState();
      ui.syncUI();
    } else if (key === 'lightAngle') {
      simState.lightAngle = value;
      updateLightingFromState();
      ui.syncUI();
    } else if (key === 'lightIntensity') {
      simState.lightIntensity = value;
      updateLightingFromState();
      ui.syncUI();
    } else if (key === 'rimIntensity') {
      simState.rimIntensity = value;
      updateLightingFromState();
      ui.syncUI();
    } else if (key === 'arLightEstimation') {
      envManager.setLightEstimationEnabled(Boolean(value));
      ui.setLightEstActive(Boolean(value));
    } else if (key === 'hudDefaultState') {
      getPersistentHudMod().then(({ setHudState }) => {
        if (typeof setHudState === 'function') setHudState(value);
      }).catch(() => {});
    }
  }
}

function applyFullPersonalizationConfig(fullCfg) {
  if (!fullCfg) return;
  for (const section of ['appearance', 'physics', 'environment']) {
    const entries = fullCfg[section];
    if (!entries) continue;
    for (const [k, v] of Object.entries(entries)) {
      if (section === 'environment' && k === 'sceneId' && urlEnvParam && ALLOWED_ENV_IDS.has(urlEnvParam)) {
        continue;
      }
      applyPersonalizationSetting(section, k, v);
    }
  }
}

let lastPersonalizationSigTime = 0;

personalizationManager.registerRuntimeBridge({
  applySetting: (section, key, value) => {
    applyPersonalizationSetting(section, key, value);
    const nowSig = Date.now();
    if (nowSig - lastPersonalizationSigTime > 1200 && sovereignSignatureChain?.recordSignedChange) {
      lastPersonalizationSigTime = nowSig;
      sovereignSignatureChain.recordSignedChange(
        'config_personalization',
        `Zmiana konfiguracji: ${section}.${key}`,
        { section, key, summary: `${section}.${key}=${String(value).slice(0, 48)}` }
      ).catch(() => {});
    }
  },
  applyFullConfig: (fullCfg) => {
    applyFullPersonalizationConfig(fullCfg);
    if (sovereignSignatureChain?.recordSignedChange) {
      sovereignSignatureChain.recordSignedChange(
        'config_personalization',
        'Zastosowano pełny profil personalizacji Ekotone',
        { summary: 'Pełna synchronizacja profilu wyglądu, fizyki i środowiska' }
      ).catch(() => {});
    }
  }
});

if (typeof localStorage !== 'undefined' && localStorage.getItem('ekotone_user_personalization_v1')) {
  const savedCfg = personalizationManager.getConfig();
  applyPersonalizationSetting('physics', 'touchSensitivity', savedCfg.physics.touchSensitivity);
  applyPersonalizationSetting('physics', 'windStrength', savedCfg.physics.windStrength);
  applyPersonalizationSetting('physics', 'smileJoy', savedCfg.physics.smileJoy);
  applyPersonalizationSetting('physics', 'smileLiveliness', savedCfg.physics.smileLiveliness);
  applyPersonalizationSetting('physics', 'expressionPreset', savedCfg.physics.expressionPreset);
  if (savedCfg.appearance) {
    applyPersonalizationSetting('appearance', 'furLength', savedCfg.appearance.furLength);
    applyPersonalizationSetting('appearance', 'furDensity', savedCfg.appearance.furDensity);
    applyPersonalizationSetting('appearance', 'clumping', savedCfg.appearance.clumping);
    applyPersonalizationSetting('appearance', 'curliness', savedCfg.appearance.curliness);
    applyPersonalizationSetting('appearance', 'roughness', savedCfg.appearance.roughness);
    applyPersonalizationSetting('appearance', 'specular', savedCfg.appearance.specular);
    applyPersonalizationSetting('appearance', 'baseColor', savedCfg.appearance.baseColor);
    applyPersonalizationSetting('appearance', 'tipColor', savedCfg.appearance.tipColor);
    applyPersonalizationSetting('appearance', 'plasmaMode', savedCfg.appearance.plasmaMode);
    applyPersonalizationSetting('appearance', 'hairstyle', savedCfg.appearance.hairstyle);
  }
}

let wasMobileViewport = window.matchMedia('(max-width: 768px)').matches;

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(currentDPR);
  renderer.setSize(window.innerWidth, window.innerHeight);

  const isMobileNow = window.matchMedia('(max-width: 768px)').matches;
  if (isMobileNow || isMobileNow !== wasMobileViewport) {
    wasMobileViewport = isMobileNow;
    applyCameraFramingForEnvironment(simState.environment);
  }
});

// 7. Zero-GC Real-Time Render Loop
const clock = new THREE.Clock();
let elapsedTime = 0.0;
const webglInertiaDisp = new THREE.Vector3(0, 0, 0);
const webglInertiaVel = new THREE.Vector3(0, 0, 0);
const webglForceTmp = new THREE.Vector3(0, 0, 0);
let hudTelemetryTimer = 0.0;

let speechWindRipple = 0.0;

let swNextRenderAt = 0;

function animate() {
  requestAnimationFrame(animate);

  if (isSoftwareRenderer && performance.now() < swNextRenderAt) {
    return;
  }

  const dt = Math.min(clock.getDelta(), 0.033);
  const vsModal = document.getElementById('ekotone-voice-studio-modal');
  const qlModal = document.getElementById('ekotone-quantum-lab-modal');
  const commerceModal = document.getElementById('ekotone-commerce-portal-modal');
  if ((vsModal && !vsModal.hidden) || (qlModal && !qlModal.hidden) || commerceModal) {
    return;
  }
  elapsedTime += dt;

  // Auto-FPS Guard: Automatically safeguards framerate on mobile and heavy scenes
  if (autoFPSGuard && !isRecordMode) {
    if (dt > 0.030) { // frame dropped below ~33 FPS
      lowFpsFrames++;
      highFpsFrames = 0;
      if (lowFpsFrames > 20) {
        if (!furSystem.isPerformanceMode()) {
          furSystem.setPerformanceMode(true);
          miniCompanion.setPerformanceMode(true);
          performanceMode = true;
          ui.setPerformanceModeActive(true);
        } else if (currentDPR > 0.85) {
          currentDPR = 0.85;
          renderer.setPixelRatio(0.85);
        }
        lowFpsFrames = 0;
        if (hudHint) {
          hudHint.textContent = 'Auto-60 FPS: Aktywowano optymalizację GPU dla pełnej płynności (S6 Edge / Mobile)';
        }
      }
    } else if (dt < 0.018) { // solid 55-60 FPS
      highFpsFrames++;
      if (highFpsFrames > 350 && currentDPR < targetDPR) {
        currentDPR = targetDPR;
        renderer.setPixelRatio(targetDPR);
        highFpsFrames = 0;
      }
    }
  }
  controls.update();

  // Decay boop shockwave
  if (boopShockwave > 0.001) {
    boopShockwave *= Math.exp(-dt * 2.8);
  } else {
    boopShockwave = 0.0;
  }

  // Decay pointer velocity smoothly
  pointerVelocity.multiplyScalar(Math.exp(-dt * 12.0));

  // Update creature breathing, eye tracking, viewer-facing AR orientation, and bounce inertia
  creature.update(dt, pointerNDC, camera.position, simState.environment === 'ar', isPointerOverCreature);

  // Update active 3D / AR environment (Studio, Meadow, Cozy Highrise, AR View)
  envManager.update(elapsedTime, simState.windStrength, creature.root);

  let physicsTexture = gpuPhysics.fallbackTexture;
  if (simState.gpuFurEnabled) {
    // Step GPGPU ping-pong Verlet physics texture (active when GPU Fur is toggled ON)
    physicsTexture = gpuPhysics.step({
      time: elapsedTime,
      dt,
      windStrength: simState.windStrength,
      gravity: synapticPhysicsEngine.gravityForce,
      creatureVelocity: creature.animState.velocity,
      creatureAngularVel: creature.animState.angularVelocity,
      pointerLocalPos,
      pointerVelocity,
      pointerActive: isPointerOverCreature,
      boopShockwave
    });
  } else {
    // Lightweight WebGL analytical spring-damper inertia (Zero GPGPU RTT passes)
    webglForceTmp.set(0, -0.32, 0);
    webglForceTmp.addScaledVector(creature.animState.velocity, -1.65);
    if (isPointerOverCreature) {
      webglForceTmp.addScaledVector(pointerVelocity, 0.85);
    }
    webglForceTmp.addScaledVector(webglInertiaDisp, -24.0);
    webglInertiaVel.addScaledVector(webglForceTmp, dt);
    webglInertiaVel.multiplyScalar(Math.exp(-5.5 * dt));
    webglInertiaDisp.addScaledVector(webglInertiaVel, dt);
    if (webglInertiaDisp.lengthSq() > 0.64) {
      webglInertiaDisp.normalize().multiplyScalar(0.8);
    }
  }

  // Update zero-G cosmic companion
  cosmicCompanion.setSleepMode?.(creature.isSleeping());
  cosmicCompanion.update(
    dt,
    elapsedTime,
    creature.root.position,
    isPointerOverCreature,
    boopShockwave
  );

  // Step continuous quantum fur evolution (Zero-GC) before updating Puffik & 3D Bridge
  const q3dTelemetry = quantumController.isFurSimulationActive()
    ? quantumController.stepFurSimulation(dt)
    : quantumController.get3DTelemetry();
  if (_prevFurSimCollapsed && !q3dTelemetry.collapsed && q3dTelemetry.furSimActive && q3dTelemetry.symbiosis?.collapseAudio) {
    quantumAudioSynth.playRecohereShimmer?.();
  }
  _prevFurSimCollapsed = Boolean(q3dTelemetry.collapsed);

  // Update miniature furry companion ("Puffik") synced to Ekotone position, scale, boop, lighting & qubit q1
  if (miniCompanion.isVisible()) {
    miniCompanion.update(dt, elapsedTime, {
      creaturePos: creature.root.position,
      creatureScale: creature.root.scale.x,
      isSleeping: creature.isSleeping(),
      isEkotonePetted: isPointerOverCreature,
      boopShockwave,
      cameraPos: camera.position,
      quantumTelemetry: q3dTelemetry
    });
  }

  // Update 3D Confidence Particle Aura synced to Neuro-Voice confidence, visemes & personality palette
  const activeViseme = Number(ekotoneVoiceModule.activeVisemeOpenness) || 0.0;
  const anySpeaking = Boolean(voiceEngine.isSpeaking || ekotoneVoiceModule.isSpeaking);
  if (confidenceAura) {
    confidenceAura.update(
      dt,
      creature.root.position,
      creature.root.scale.x,
      voiceEngine.getConfidenceMetrics ? voiceEngine.getConfidenceMetrics() : null,
      anySpeaking,
      creature.isSleeping(),
      currentDPR,
      activeViseme
    );
  }

  const targetSpeechWind = anySpeaking ? (0.18 + activeViseme * 0.42) : 0.0;
  speechWindRipple = THREE.MathUtils.damp(speechWindRipple, targetSpeechWind, 8.0, dt);

  quantum3DBridge.update(
    dt,
    elapsedTime,
    creature.root.position,
    miniCompanion.getStateSnapshot().pos,
    miniCompanion.isVisible(),
    q3dTelemetry
  );

  // Sync sleep UI state if creature woke up via boop or tap
  const isSleepingNow = creature.isSleeping();
  ui.setSleepModeActive(isSleepingNow);
  demoShowcase?.setSleepState(isSleepingNow);

  // Stream high-frequency simulation metrics to vitality telemetry engine
  vitalityEngine.recordSample({
    velocityLength: (creature && creature.animState && creature.animState.velocity) ? creature.animState.velocity.length() : 0,
    angularVelLength: (creature && creature.animState && creature.animState.angularVelocity) ? creature.animState.angularVelocity.length() : 0,
    displacementLength: webglInertiaDisp ? webglInertiaDisp.length() : 0,
    pointerVelocityLength: pointerVelocity ? pointerVelocity.length() : 0,
    boopShockwave,
    isPointerOver: isPointerOverCreature,
    smileJoy: simState.smileJoy,
    smileLiveliness: simState.smileLiveliness,
    isSleeping: creature.isSleeping(),
    dt,
    performanceMode,
    gpuFurEnabled: simState.gpuFurEnabled
  });

  // Periodically stream simulation telemetry to persistent HUD dock, 4D controller & emotional voice modulator
  const loopFps = dt > 0 ? Math.min(Math.round(1 / dt), 60) : 60;
  hud4DController.updateSimulationContext({
    camera,
    controlsTarget: controls.target,
    environment: simState.environment,
    keyColor: simState.keyColor,
    rimIntensity: simState.rimIntensity,
    isSleeping: creature.isSleeping(),
    isSpeaking: Boolean(voiceEngine.isSpeaking),
    fps: loopFps,
    performanceMode
  });

  const camDx = camera.position.x - controls.target.x;
  const camDy = camera.position.y - controls.target.y;
  const camDz = camera.position.z - controls.target.z;
  const camAzimuth = Math.atan2(camDx, Math.max(0.2, Math.abs(camDz)));
  const camElevation = Math.atan2(camDy, Math.hypot(camDx, camDz) || 1);
  const cursorDist = _holoWorldCursor.distanceTo(creature.root.position);

  _creatureProjVec.copy(creature.root.position);
  _creatureProjVec.y += 0.08 * (creature.root.scale?.y || 1);
  _creatureProjVec.project(camera);
  const creatureScreenX = (_creatureProjVec.x * 0.5 + 0.5) * window.innerWidth;
  const creatureScreenY = (-_creatureProjVec.y * 0.5 + 0.5) * window.innerHeight;

  if (_creatureFaceObj && _creatureFaceObj.getWorldPosition) {
    _creatureFaceObj.getWorldPosition(_headProjVec);
    _headProjVec.y += 0.14 * (creature.root.scale?.y || 1);
  } else {
    _headProjVec.copy(creature.root.position);
    _headProjVec.y += 0.22 * (creature.root.scale?.y || 1);
  }
  _headProjVec.project(camera);
  const headScreenX = (_headProjVec.x * 0.5 + 0.5) * window.innerWidth;
  const headScreenY = (-_headProjVec.y * 0.5 + 0.5) * window.innerHeight;

  if (speechBubble3D && speechBubble3D.isVisible()) {
    speechBubble3D.updatePosition(headScreenX, headScreenY, _creatureProjVec.z > 1.0);
  }

  miniCompanion.getHeadWorldPosition(_companionProjVec);
  _companionProjVec.project(camera);
  const compScreenX = (_companionProjVec.x * 0.5 + 0.5) * window.innerWidth;
  const compScreenY = (-_companionProjVec.y * 0.5 + 0.5) * window.innerHeight;

  const compState = miniCompanion.getStateSnapshot();
  if (!publicReleasePolicy.isPublicLockActive()) {
    socialInteractionManager.update(dt, {
      ekotone: {
        isSleeping: creature.isSleeping(),
        isPetted: isPointerOverCreature,
        isSpeaking: Boolean(voiceEngine.isSpeaking || ekotoneVoiceModule.isSpeaking),
        joy: simState.smileJoy || 0.85,
        scale: creature.root.scale?.x || 1.0,
        worldPos: creature.root.position,
        screenX: headScreenX,
        screenY: headScreenY
      },
      puffik: {
        visible: compState.visible,
        isSleeping: compState.isSleeping,
        isPetted: compState.isPetted,
        isGrabbed: compState.isGrabbed,
        isHandGuided: compState.isHandGuided,
        isSpeaking: compState.isSpeaking,
        formationMode: compState.formationMode,
        worldPos: compState.pos,
        screenX: compScreenX,
        screenY: compScreenY
      }
    });
  }
  const socialSnap = socialInteractionManager.getSnapshot();

  const currentEp = envManager.getCurrentEpoch ? envManager.getCurrentEpoch() : null;
  const aiSnap = localModelBridge.getSnapshot();
  const aiPulse = aiSnap.autoSyncHologram ? (Number(aiSnap.streamPulse) || 0) : 0;
  const vadSnap = advancedVoiceEngine.getVadSnapshot ? advancedVoiceEngine.getVadSnapshot() : { volumeLevel: 0, isUserSpeaking: false };

  miniCompanion.setVoiceActivityInput?.({
    micVolume: vadSnap.volumeLevel,
    isUserSpeaking: vadSnap.isUserSpeaking,
    aiOutputLevel: voiceEngine.isSpeaking ? 0.55 : aiPulse * 0.65
  });
  miniCompanion.setAiActivityPulse?.(aiPulse, Boolean(aiSnap.isThinking));

  if (_holoHudMod?.holographicHUD?.mounted) {
    _holoHudMod.holographicHUD.updateFrom3D({
      dt,
      ndcX: pointerNDC.x,
      ndcY: pointerNDC.y,
      worldX: _holoWorldCursor.x,
      worldY: _holoWorldCursor.y,
      worldZ: _holoWorldCursor.z,
      distance: cursorDist,
      isOverCreature: isPointerOverCreature,
      cameraAzimuth: camAzimuth,
      cameraElevation: camElevation,
      environment: simState.environment,
      isSpeaking: Boolean(voiceEngine.isSpeaking),
      isSleeping: creature.isSleeping(),
      creatureScreenX,
      creatureScreenY,
      headScreenX,
      headScreenY,
      creatureVisible: _creatureProjVec.z <= 1.0,
      keyColor: simState.keyColor,
      lightAngle: simState.lightAngle,
      lightIntensity: simState.lightIntensity,
      rimIntensity: simState.rimIntensity,
      sleepBlend: envManager.getSleepBlend ? envManager.getSleepBlend() : (creature.isSleeping() ? 1 : 0),
      epochIndex: currentEp?.index ?? 0,
      epochName: currentEp?.name || 'Pustka Aethelgardu',
      boopShockwave,
      companionVisible: miniCompanion.isVisible(),
      companionState: compState,
      socialSnapshot: socialSnap,
      aiThinking: Boolean(aiSnap.isThinking),
      aiStreaming: Boolean(aiSnap.isStreaming),
      aiPulse
    });
  }

  hudTelemetryTimer += dt;
  if (hudTelemetryTimer >= 0.3) {
    hudTelemetryTimer = 0.0;
    if (persistentHudMounted && _persistentHudMod?.updateHudTelemetry) {
      _persistentHudMod.updateHudTelemetry({
        fps: loopFps,
        strands: performanceMode ? 18000 : 60000,
        moodJoy: Math.round((simState.smileJoy || 0.85) * 100),
        isSleeping: creature.isSleeping()
      });
    }
    if (voiceEngine.updateEmotionalState) {
      voiceEngine.updateEmotionalState(vitalityEngine.getSnapshot());
    }
  }

  // Update shared fur uniforms (zero-GC)
  const u = furSystem.sharedUniforms;
  u.uPhysicsTex.value = physicsTexture;
  u.uTime.value = elapsedTime;
  u.uWindStrength.value = (Number(simState.windStrength) || 0.95) + speechWindRipple;
  u.uCosmicWave.value = q3dTelemetry?.symbiosis?.furModulation
    ? elapsedTime + (q3dTelemetry.phaseRad || 0) * 0.5 + (q3dTelemetry.entanglement || 0) * 1.15
    : elapsedTime;
  u.uSleepDim.value = creature.getSleepBlend();
  u.uPointerLocalPos.value.copy(pointerLocalPos);
  u.uPointerActive.value = isPointerOverCreature ? 1.0 : 0.0;
  u.uWebGLInertia.value.copy(webglInertiaDisp);
  u.uBoopShockwave.value = boopShockwave;

  if (q3dTelemetry && q3dTelemetry.symbiosis?.furModulation && (q3dTelemetry.furSimActive || q3dTelemetry.entanglement > 0.08 || q3dTelemetry.recentCollapse)) {
    u.uQuantumActive.value = q3dTelemetry.furSimActive
      ? 1.0
      : Math.min(0.65, (q3dTelemetry.entanglement || 0) * 0.7 + (q3dTelemetry.recentCollapse ? 0.5 : 0));
    u.uQuantumSuperposition.value = q3dTelemetry.superposition0 ?? q3dTelemetry.superposition ?? 0.0;
    u.uQuantumEntanglement.value = q3dTelemetry.entanglement ?? 0.0;
    u.uQuantumPhase.value = q3dTelemetry.phaseRad ?? 0.0;
    u.uQuantumEigenBias.value = q3dTelemetry.eigenBias0 ?? 1.0;
    u.uQuantumCoherence.value = q3dTelemetry.coherenceFactor ?? 1.0;
    u.uQuantumRabiFreq.value = q3dTelemetry.rabiFreqHz ?? 0.75;
    u.uQuantumCollapseFlash.value = q3dTelemetry.collapsePulse ?? 0.0;
  } else {
    u.uQuantumActive.value = 0.0;
    u.uQuantumCollapseFlash.value = 0.0;
  }

  if (isSoftwareRenderer) {
    const t0 = performance.now();
    renderer.render(scene, camera);
    const renderMs = performance.now() - t0;
    swNextRenderAt = performance.now() + Math.min(220, Math.max(24, renderMs * 0.6));
  } else {
    renderer.render(scene, camera);
  }
}

animate();

if (singleFeatureQuantumDemo) {
  // Auto-start single-feature demo: live Bell |Φ+⟩ fur superposition & entanglement (Ekotone + Puffik)
  launchQuantumFurSimulation({ regime: 'bell_entanglement' });
} else {
  // Okresowe naliczanie XP mowy za czas spędzony z Ekotone w 3D (co 20 sekund)
  setInterval(() => {
    if (typeof document !== 'undefined' && !document.hidden) {
      ekotoneVoiceModule.recordInteraction('tick', { amount: 1 });
    }
  }, 20000);
}

if (isDirectOwnerSetupUrl() && !_directOwnerBootTriggered && !document.getElementById('ekotone-commerce-portal-modal')) {
  _directOwnerBootTriggered = true;
  openCommercePortalLazy({ initialTab: 'owner_setup' });
} else if (!_commercePortalModPromise) {
  setTimeout(() => {
    if (!_commercePortalModPromise) {
      _commercePortalModPromise = import('./shop/commercePortalModal.js').catch(() => {
        _commercePortalModPromise = null;
        return null;
      });
    }
  }, 150);
}

// Globalne skróty klawiszowe Ekotone 3D: M (menu), ? (pomoc), 1-5 (sceny), Space (salto), C (1/2 stworki), P (PNG), V/Shift+V (mowa)
const SHORTCUT_ENV_ORDER = ['studio', 'multiverse', 'meadow', 'highrise', 'ar'];

window.addEventListener('keydown', (e) => {
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select' || document.activeElement?.isContentEditable) {
    return;
  }
  if (singleFeatureQuantumDemo) {
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      const starPos = (cosmicCompanion && cosmicCompanion.getCorePosition) ? cosmicCompanion.getCorePosition() : null;
      creature.triggerSalto('frontflip', starPos, () => {
        boopShockwave = 1.0;
      });
      if (miniCompanion.isVisible()) {
        miniCompanion.triggerMiniPirouette?.();
      }
      return;
    }
    if (e.code === 'KeyC') {
      e.preventDefault();
      const nextCount = publicReleasePolicy.toggleCreaturesCount();
      const twoCreatures = nextCount === 2;
      miniCompanion.setVisible(twoCreatures);
      if (twoCreatures) miniCompanion.triggerSummonHop?.();
      demoShowcase?.setCreaturesCount(nextCount);
      return;
    }
    if (e.code === 'KeyP') {
      e.preventDefault();
      capturePostcardPNG();
      return;
    }
    if (e.code === 'KeyR') {
      e.preventDefault();
      applyCameraFramingForEnvironment(simState.environment);
      return;
    }
    if (/^Digit[1-4]$/.test(e.code) && !e.shiftKey) {
      const idx = Number(e.code.replace('Digit', '')) - 1;
      const targetEnv = SHORTCUT_ENV_ORDER[idx];
      if (targetEnv && targetEnv !== 'ar') {
        e.preventDefault();
        applyEnvironmentPreset(targetEnv);
        demoShowcase?.setActiveEnvironment(targetEnv);
        ui.setActiveEnvironment?.(targetEnv);
        ui.syncUI();
      }
      return;
    }
    return;
  }
  if (e.key === 'Escape' && isShortcutsModalOpen()) {
    e.preventDefault();
    closeShortcutsModal();
    return;
  }
  if (e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }
  if (e.key === '?' || (e.code === 'Slash' && e.shiftKey)) {
    e.preventDefault();
    toggleShortcutsModal();
    return;
  }
  if (e.code === 'KeyM') {
    e.preventDefault();
    ui.toggleWiderMenu?.();
    return;
  }
  if (e.code === 'KeyV') {
    e.preventDefault();
    if (e.shiftKey) {
      openVoiceStudioLazy();
    } else {
      ekotoneSpeechRecognition.toggleListening();
    }
    return;
  }
  if (e.code === 'KeyQ' && e.shiftKey) {
    e.preventDefault();
    openQuantumLabLazy();
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    const starPos = (cosmicCompanion && cosmicCompanion.getCorePosition) ? cosmicCompanion.getCorePosition() : null;
    ekotoneVoiceModule.recordInteraction('salto', { saltoType: 'frontflip' });
    creature.triggerSalto('frontflip', starPos, () => {
      boopShockwave = 1.0;
    });
    if (hudHint) hudHint.textContent = t('hudSalto');
    return;
  }
  if (e.code === 'KeyC') {
    e.preventDefault();
    const nextCount = publicReleasePolicy.toggleCreaturesCount();
    const twoCreatures = nextCount === 2;
    miniCompanion.setVisible(twoCreatures);
    if (twoCreatures) miniCompanion.triggerSummonHop?.();
    ui.setCreaturesCount?.(nextCount);
    demoShowcase?.setCreaturesCount(nextCount);
    if (hudHint) hudHint.textContent = twoCreatures ? t('hudTwoCreatures') : t('hudOneCreature');
    return;
  }
  if (e.code === 'KeyP') {
    e.preventDefault();
    capturePostcardPNG();
    return;
  }
  if (/^Digit[1-5]$/.test(e.code) && !e.shiftKey) {
    const idx = Number(e.code.replace('Digit', '')) - 1;
    const targetEnv = SHORTCUT_ENV_ORDER[idx];
    if (targetEnv) {
      e.preventDefault();
      applyEnvironmentPreset(targetEnv);
      ui.setActiveEnvironment(targetEnv);
      ui.syncUI();
    }
  }
});

