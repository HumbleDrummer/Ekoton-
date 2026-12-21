// @ts-nocheck -- TODO: migrate to strict checkJs
// Minimalist, XSS-safe Glassmorphic DOM UI for GPU Fur Simulation
// Features:
// 1. Primary Scene Selection Menu as a top-floating glass pill bar
// 2. Collapsible Materials & Lighting Settings panel on the side
// 3. Native Google Sans font typography with full fallbacks
// 4. Strict pure safe DOM construction with input sanitization

import { ENVIRONMENT_PRESETS, sanitizeEnvId } from './environments.js';
import { publicReleasePolicy } from './config/publicReleasePolicy.js';
import { getLang, setLang, toggleLang, subscribeLang, t, getEnvDisplayName } from './config/i18n.js';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function clampNumber(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function sanitizeHexColor(val, fallback) {
  if (typeof val === 'string' && HEX_COLOR_REGEX.test(val.trim())) {
    return val.trim();
  }
  return fallback;
}

export const FUR_PRESETS = [
  {
    name: 'Quantum Plasma',
    baseColor: '#0a1824',
    tipColor: '#f59e0b',
    furLength: 0.48,
    furDensity: 0.96,
    roughness: 0.42,
    specular: 1.10,
    clumping: 0.48,
    curliness: 0.28,
    plasmaMode: true
  },
  {
    name: 'Sakura Mochi',
    baseColor: '#5e2bff',
    tipColor: '#ff9ec7',
    furLength: 0.31,
    furDensity: 0.75,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.35,
    curliness: 0.23,
    plasmaMode: false
  },
  {
    name: 'Golden Fluff',
    baseColor: '#7c3f14',
    tipColor: '#fde68a',
    furLength: 0.38,
    furDensity: 0.92,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.64,
    curliness: 0.58,
    plasmaMode: false
  },
  {
    name: 'Midnight Velvet',
    baseColor: '#131638',
    tipColor: '#67e8f9',
    furLength: 0.29,
    furDensity: 0.95,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.44,
    curliness: 0.15,
    plasmaMode: false
  },
  {
    name: 'Matcha Puff',
    baseColor: '#1e4631',
    tipColor: '#bbf7d0',
    furLength: 0.36,
    furDensity: 0.86,
    roughness: 0.77,
    specular: 0.24,
    clumping: 0.62,
    curliness: 0.72,
    plasmaMode: false
  }
];

export function createMinimalUI(container, state, onChange) {
  // =========================================================================
  // 1. TOP-LEFT WIDER MENU TOGGLE + PRIMARY SCENE SELECTION MENU
  // =========================================================================
  const WIDER_MENU_STORAGE_KEY = 'ekotone_wider_menu_open_v1';
  let isWiderMenuOpen = typeof window !== 'undefined' ? window.innerWidth > 768 : true;
  try {
    const savedMenu = localStorage.getItem(WIDER_MENU_STORAGE_KEY);
    if (savedMenu === '0' || savedMenu === 'false') {
      isWiderMenuOpen = false;
    } else if (savedMenu === '1' || savedMenu === 'true') {
      isWiderMenuOpen = true;
    }
  } catch {}

  let pageNavEl = document.getElementById('page-nav');
  if (!pageNavEl) {
    pageNavEl = document.createElement('nav');
    pageNavEl.id = 'page-nav';
    pageNavEl.setAttribute('aria-label', 'Przełącznik symulacji');
    document.body.appendChild(pageNavEl);
  }

  let widerMenuToggleBtn = document.getElementById('btn-wider-menu');
  if (!widerMenuToggleBtn) {
    widerMenuToggleBtn = document.createElement('button');
    widerMenuToggleBtn.id = 'btn-wider-menu';
    widerMenuToggleBtn.type = 'button';
    widerMenuToggleBtn.className = 'nav-pill wider-menu-toggle-btn';
    pageNavEl.appendChild(widerMenuToggleBtn);
  }

  let sceneNav = document.getElementById('scene-nav');
  if (!sceneNav) {
    sceneNav = document.createElement('nav');
    sceneNav.id = 'scene-nav';
    sceneNav.className = 'scene-nav-bar';
    sceneNav.setAttribute('aria-label', 'Scene Selection');
    document.body.appendChild(sceneNav);
  }
  sceneNav.replaceChildren();

  function applyWiderMenuState(nextOpen) {
    isWiderMenuOpen = Boolean(nextOpen);
    document.body?.classList.toggle('wider-menu-collapsed', !isWiderMenuOpen);
    widerMenuToggleBtn.classList.toggle('is-open', isWiderMenuOpen);
    widerMenuToggleBtn.setAttribute('aria-expanded', String(isWiderMenuOpen));
    widerMenuToggleBtn.textContent = isWiderMenuOpen ? t('widerMenuOpen') : t('widerMenuClosed');
    widerMenuToggleBtn.setAttribute('aria-label', isWiderMenuOpen ? t('widerMenuOpen') : t('widerMenuClosed'));
    try {
      localStorage.setItem(WIDER_MENU_STORAGE_KEY, isWiderMenuOpen ? '1' : '0');
    } catch {}
  }

  widerMenuToggleBtn.onclick = (e) => {
    e.stopPropagation();
    applyWiderMenuState(!isWiderMenuOpen);
  };
  applyWiderMenuState(isWiderMenuOpen);

  const sceneCluster = document.createElement('div');
  sceneCluster.className = 'scene-nav-group scene-nav-group-scenes';
  sceneCluster.setAttribute('role', 'group');
  sceneCluster.setAttribute('aria-label', 'Scenes');

  const actionCluster = document.createElement('div');
  actionCluster.className = 'scene-nav-group scene-nav-group-actions';
  actionCluster.setAttribute('role', 'group');
  actionCluster.setAttribute('aria-label', 'Simulation & Voice Actions');

  const demoCluster = document.createElement('div');
  demoCluster.className = 'scene-nav-group scene-nav-group-demo';
  demoCluster.setAttribute('role', 'group');
  demoCluster.setAttribute('aria-label', 'Demo, Shortcuts & Language');

  sceneNav.appendChild(sceneCluster);
  sceneNav.appendChild(actionCluster);
  sceneNav.appendChild(demoCluster);

  const sceneButtons = {};

  for (const env of ENVIRONMENT_PRESETS) {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'scene-pill';
    pill.setAttribute('data-env', env.id);
    pill.setAttribute('aria-label', `${getEnvDisplayName(env.id)} · ${env.subtitle}`);
    const isCurrent = (state.environment || 'studio') === env.id;
    if (isCurrent) {
      pill.classList.add('active');
      pill.setAttribute('aria-selected', 'true');
    } else {
      pill.setAttribute('aria-selected', 'false');
    }

    const dot = document.createElement('span');
    dot.className = 'scene-pill-dot';

    const label = document.createElement('span');
    label.className = 'scene-pill-label';
    label.textContent = getEnvDisplayName(env.id);

    pill.appendChild(dot);
    pill.appendChild(label);

    pill.addEventListener('click', () => {
      const safeEnv = sanitizeEnvId(env.id, 'studio');
      state.environment = safeEnv;
      updateEnvSelectionUI(safeEnv);
      onChange('environment', safeEnv);
    });

    sceneButtons[env.id] = pill;
    sceneCluster.appendChild(pill);
  }

  const topGpuFurPill = document.createElement('button');
  topGpuFurPill.type = 'button';
  topGpuFurPill.className = 'scene-pill gpu-fur-pill';
  topGpuFurPill.setAttribute('aria-label', 'Toggle between default WebGL Fur and full GPU Fur');

  const topGpuDot = document.createElement('span');
  topGpuDot.className = 'scene-pill-dot';

  const topGpuLabel = document.createElement('span');
  topGpuLabel.className = 'scene-pill-label';

  topGpuFurPill.appendChild(topGpuDot);
  topGpuFurPill.appendChild(topGpuLabel);
  actionCluster.appendChild(topGpuFurPill);

  // Top Acrobatic Salto Pill
  const topSaltoPill = document.createElement('button');
  topSaltoPill.type = 'button';
  topSaltoPill.className = 'scene-pill salto-nav-pill';
  topSaltoPill.setAttribute('aria-label', t('navSalto'));
  topSaltoPill.innerHTML = `<span class="scene-pill-dot" style="background:#38bdf8;box-shadow:0 0 8px #38bdf8;"></span><span class="scene-pill-label">${t('navSalto')}</span>`;
  topSaltoPill.addEventListener('click', () => {
    onChange('triggerSalto', 'frontflip');
  });
  actionCluster.appendChild(topSaltoPill);

  // Top Ekotone Voice / Speech Evolution Pill
  let lastVoiceSnapshot = null;
  const topVoicePill = document.createElement('button');
  topVoicePill.id = 'btn-speech-evolution';
  topVoicePill.type = 'button';
  topVoicePill.className = 'scene-pill speech-nav-pill whitespace-nowrap';
  topVoicePill.setAttribute('aria-label', t('navSpeech'));
  topVoicePill.innerHTML = `<span class="scene-pill-dot" style="background:#c084fc;box-shadow:0 0 8px #c084fc;"></span><span class="scene-pill-label">${t('navSpeech')}</span>`;
  topVoicePill.addEventListener('click', () => {
    onChange('triggerSpeech', true);
  });
  actionCluster.appendChild(topVoicePill);

  // Top Hard Master Quantum Computer Lab Pill
  const topQuantumPill = document.createElement('button');
  topQuantumPill.id = 'btn-quantum-lab';
  topQuantumPill.type = 'button';
  topQuantumPill.className = 'scene-pill quantum-nav-pill whitespace-nowrap';
  topQuantumPill.setAttribute('aria-label', t('navQuantum'));
  topQuantumPill.innerHTML = `<span class="scene-pill-dot" style="background:#06b6d4;box-shadow:0 0 8px #06b6d4;"></span><span class="scene-pill-label">${t('navQuantum')}</span>`;
  topQuantumPill.addEventListener('click', () => {
    onChange('openQuantumLab', true);
  });
  actionCluster.appendChild(topQuantumPill);

  // Top Mobile / Ultra-Performance 60 FPS Pill
  const topPerfPill = document.createElement('button');
  topPerfPill.type = 'button';
  topPerfPill.className = 'scene-pill perf-nav-pill';
  topPerfPill.setAttribute('aria-label', t('navPerf'));
  topPerfPill.innerHTML = `<span class="scene-pill-dot" style="background:#facc15;box-shadow:0 0 8px #facc15;"></span><span class="scene-pill-label">${t('navPerf')}</span>`;
  actionCluster.appendChild(topPerfPill);

  // Top 1-Click Creature Count Toggle (1 Stworek / 2 Stworki)
  const topCreaturePill = document.createElement('button');
  topCreaturePill.id = 'btn-creature-count';
  topCreaturePill.type = 'button';
  topCreaturePill.className = 'scene-pill creature-toggle-pill';
  topCreaturePill.setAttribute('aria-label', '1 / 2 Creatures Toggle');
  const topCreatureDot = document.createElement('span');
  topCreatureDot.className = 'scene-pill-dot';
  const topCreatureLabel = document.createElement('span');
  topCreatureLabel.className = 'scene-pill-label';
  topCreaturePill.appendChild(topCreatureDot);
  topCreaturePill.appendChild(topCreatureLabel);
  topCreaturePill.addEventListener('click', () => {
    onChange('toggleCreaturesCount', true);
  });
  actionCluster.appendChild(topCreaturePill);

  // Top Store & Warehouse Pill (Gated in Public Edition)
  const topShopPill = document.createElement('button');
  topShopPill.type = 'button';
  topShopPill.className = 'scene-pill shop-nav-pill';
  topShopPill.setAttribute('aria-label', t('navShop'));
  topShopPill.innerHTML = `<span class="scene-pill-dot" style="background:#ec4899;box-shadow:0 0 8px #ec4899;"></span><span class="scene-pill-label">${t('navShop')}</span>`;
  topShopPill.addEventListener('click', () => {
    onChange('openStore', true);
  });
  actionCluster.appendChild(topShopPill);

  // Top Terminal & AI Chat Pill (Gated in Public Edition)
  const topTerminalPill = document.createElement('button');
  topTerminalPill.type = 'button';
  topTerminalPill.className = 'scene-pill terminal-nav-pill';
  topTerminalPill.setAttribute('aria-label', t('navTerminal'));
  topTerminalPill.innerHTML = `<span class="scene-pill-dot" style="background:#10b981;box-shadow:0 0 8px #10b981;"></span><span class="scene-pill-label">${t('navTerminal')}</span>`;
  topTerminalPill.addEventListener('click', () => {
    onChange('openTerminal', true);
  });
  actionCluster.appendChild(topTerminalPill);

  // Top Personalization Window Pill (Gated in Public Edition)
  const topPersonalizationPill = document.createElement('button');
  topPersonalizationPill.type = 'button';
  topPersonalizationPill.className = 'scene-pill personalization-nav-pill';
  topPersonalizationPill.setAttribute('aria-label', t('navOptions'));
  topPersonalizationPill.innerHTML = `<span class="scene-pill-dot" style="background:#38bdf8;box-shadow:0 0 8px #38bdf8;"></span><span class="scene-pill-label">${t('navOptions')}</span>`;
  topPersonalizationPill.addEventListener('click', () => {
    onChange('openPersonalization', true);
  });
  actionCluster.appendChild(topPersonalizationPill);

  // Top Interactive Polish Guide Pill (Gated in Public Edition)
  const topGuidePill = document.createElement('button');
  topGuidePill.type = 'button';
  topGuidePill.className = 'scene-pill guide-nav-pill';
  topGuidePill.setAttribute('aria-label', t('navGuide'));
  topGuidePill.innerHTML = `<span class="scene-pill-dot" style="background:#34d399;box-shadow:0 0 8px #34d399;"></span><span class="scene-pill-label">${t('navGuide')}</span>`;
  topGuidePill.addEventListener('click', () => {
    onChange('openGuide', true);
  });
  actionCluster.appendChild(topGuidePill);

  // Top Public Demo Showcase Buttons (Postcard PNG, Cinema Mode, Welcome Card, Keyboard Shortcuts)
  const topPostcardPill = document.createElement('button');
  topPostcardPill.id = 'btn-postcard-png';
  topPostcardPill.type = 'button';
  topPostcardPill.className = 'scene-pill postcard-nav-pill whitespace-nowrap';
  topPostcardPill.setAttribute('aria-label', t('navPostcard'));
  topPostcardPill.innerHTML = `<span class="scene-pill-dot" style="background:#f472b6;"></span><span class="scene-pill-label">${t('navPostcard')}</span>`;
  topPostcardPill.addEventListener('click', () => {
    onChange('capturePostcard', true);
  });
  demoCluster.appendChild(topPostcardPill);

  const topCinemaPill = document.createElement('button');
  topCinemaPill.id = 'btn-cinema-mode';
  topCinemaPill.type = 'button';
  topCinemaPill.className = 'scene-pill cinema-nav-pill whitespace-nowrap';
  topCinemaPill.setAttribute('aria-label', t('navCinema'));
  topCinemaPill.innerHTML = `<span class="scene-pill-dot" style="background:#a78bfa;"></span><span class="scene-pill-label">${t('navCinema')}</span>`;
  topCinemaPill.addEventListener('click', () => {
    onChange('toggleCinemaMode', true);
  });
  demoCluster.appendChild(topCinemaPill);

  const topWelcomePill = document.createElement('button');
  topWelcomePill.id = 'btn-demo-welcome';
  topWelcomePill.type = 'button';
  topWelcomePill.className = 'scene-pill welcome-nav-pill whitespace-nowrap';
  topWelcomePill.setAttribute('aria-label', t('navDemo'));
  topWelcomePill.innerHTML = `<span class="scene-pill-dot" style="background:#2dd4bf;"></span><span class="scene-pill-label">${t('navDemo')}</span>`;
  topWelcomePill.addEventListener('click', () => {
    onChange('openWelcomeCard', true);
  });
  demoCluster.appendChild(topWelcomePill);

  const topShortcutsPill = document.createElement('button');
  topShortcutsPill.id = 'btn-keyboard-shortcuts';
  topShortcutsPill.type = 'button';
  topShortcutsPill.className = 'scene-pill shortcuts-nav-pill whitespace-nowrap';
  topShortcutsPill.setAttribute('aria-label', t('navShortcuts'));
  topShortcutsPill.innerHTML = `<span class="scene-pill-dot" style="background:#94a3b8;"></span><span class="scene-pill-label">${t('navShortcuts')}</span>`;
  topShortcutsPill.addEventListener('click', () => {
    onChange('openShortcuts', true);
  });
  demoCluster.appendChild(topShortcutsPill);

  // Main Menu Segmented Language Switcher: PL | EN
  const langSwitchWrap = document.createElement('div');
  langSwitchWrap.id = 'ekotone-lang-switch';
  langSwitchWrap.className = 'lang-switch-group whitespace-nowrap';
  langSwitchWrap.setAttribute('role', 'group');
  langSwitchWrap.setAttribute('aria-label', 'Język interfejsu / Interface Language');

  const btnLangPl = document.createElement('button');
  btnLangPl.type = 'button';
  btnLangPl.className = 'lang-switch-btn font-mono whitespace-nowrap';
  btnLangPl.textContent = 'PL';
  btnLangPl.setAttribute('data-lang', 'pl');
  btnLangPl.addEventListener('click', () => setLang('pl'));

  const btnLangEn = document.createElement('button');
  btnLangEn.type = 'button';
  btnLangEn.className = 'lang-switch-btn font-mono whitespace-nowrap';
  btnLangEn.textContent = 'EN';
  btnLangEn.setAttribute('data-lang', 'en');
  btnLangEn.addEventListener('click', () => setLang('en'));

  langSwitchWrap.appendChild(btnLangPl);
  langSwitchWrap.appendChild(btnLangEn);
  demoCluster.appendChild(langSwitchWrap);

  // Pre-Publication GitHub Release Gate Button
  const topReleaseGatePill = document.createElement('button');
  topReleaseGatePill.id = 'btn-release-gate';
  topReleaseGatePill.type = 'button';
  topReleaseGatePill.className = 'scene-pill release-gate-pill whitespace-nowrap';
  topReleaseGatePill.setAttribute('aria-label', 'Public GitHub Release Gate');
  const topGateDot = document.createElement('span');
  topGateDot.className = 'scene-pill-dot';
  const topGateLabel = document.createElement('span');
  topGateLabel.className = 'scene-pill-label';
  topReleaseGatePill.appendChild(topGateDot);
  topReleaseGatePill.appendChild(topGateLabel);
  topReleaseGatePill.addEventListener('click', () => {
    onChange('openReleaseGate', true);
  });
  demoCluster.appendChild(topReleaseGatePill);

  const topCommercePill = document.createElement('button');
  topCommercePill.id = 'btn-commerce-portal';
  topCommercePill.type = 'button';
  topCommercePill.className = 'scene-pill whitespace-nowrap';
  topCommercePill.setAttribute('aria-label', t('navOwnerPortal'));
  const topCommerceDot = document.createElement('span');
  topCommerceDot.className = 'scene-pill-dot';
  const topCommerceLabel = document.createElement('span');
  topCommerceLabel.className = 'scene-pill-label';
  topCommerceLabel.textContent = t('navOwnerPortal');
  topCommercePill.appendChild(topCommerceDot);
  topCommercePill.appendChild(topCommerceLabel);
  topCommercePill.addEventListener('click', () => {
    onChange('openCommercePortal', 'owner_setup');
  });
  demoCluster.appendChild(topCommercePill);

  // =========================================================================
  // 2. COLLAPSIBLE MATERIALS & LIGHTING SETTINGS PANEL (SIDE GLASS CARD ON DESKTOP, BOTTOM SHEET ON MOBILE)
  // =========================================================================
  container.replaceChildren();

  // Mobile Bottom Sheet Backdrop & Bottom Controls Trigger Button (hidden on desktop via CSS)
  let mobileBackdrop = document.getElementById('mobile-sheet-backdrop');
  if (!mobileBackdrop) {
    mobileBackdrop = document.createElement('div');
    mobileBackdrop.id = 'mobile-sheet-backdrop';
    mobileBackdrop.className = 'mobile-sheet-backdrop';
    mobileBackdrop.setAttribute('aria-hidden', 'true');
    document.body.appendChild(mobileBackdrop);
  }

  let mobileFloatingBar = document.getElementById('mobile-floating-bar');
  if (!mobileFloatingBar) {
    mobileFloatingBar = document.createElement('div');
    mobileFloatingBar.id = 'mobile-floating-bar';
    mobileFloatingBar.className = 'mobile-floating-bar';
    document.body.appendChild(mobileFloatingBar);
  }
  mobileFloatingBar.replaceChildren();

  // Mobile quick flip button
  const mobileSaltoBtn = document.createElement('button');
  mobileSaltoBtn.type = 'button';
  mobileSaltoBtn.className = 'mobile-quick-btn mobile-salto-btn';
  mobileSaltoBtn.innerHTML = '<span>🤸‍♂️ Salto</span>';
  mobileSaltoBtn.setAttribute('aria-label', 'Wykonaj salto');
  mobileSaltoBtn.addEventListener('click', () => {
    onChange('triggerSalto', 'frontflip');
  });

  // Mobile quick Voice / Speech Studio button
  const mobileVoiceBtn = document.createElement('button');
  mobileVoiceBtn.type = 'button';
  mobileVoiceBtn.className = 'mobile-quick-btn mobile-voice-btn whitespace-nowrap';
  mobileVoiceBtn.innerHTML = `<span>${t('mobileVoice')}</span>`;
  mobileVoiceBtn.setAttribute('aria-label', t('navSpeech'));
  mobileVoiceBtn.addEventListener('click', () => {
    onChange('triggerSpeech', true);
  });

  // Mobile quick Quantum Computer Lab button
  const mobileQuantumBtn = document.createElement('button');
  mobileQuantumBtn.type = 'button';
  mobileQuantumBtn.className = 'mobile-quick-btn mobile-quantum-btn whitespace-nowrap';
  mobileQuantumBtn.innerHTML = `<span>${t('mobileQuantum')}</span>`;
  mobileQuantumBtn.setAttribute('aria-label', t('navQuantum'));
  mobileQuantumBtn.addEventListener('click', () => {
    onChange('openQuantumLab', true);
  });

  // Mobile 60 FPS toggle button
  const mobilePerfBtn = document.createElement('button');
  mobilePerfBtn.type = 'button';
  mobilePerfBtn.className = 'mobile-quick-btn mobile-perf-btn';
  mobilePerfBtn.innerHTML = '<span>⚡ 60 FPS</span>';
  mobilePerfBtn.setAttribute('aria-label', 'Tryb Ultra Płynności 60 FPS');

  let mobileControlsBtn = document.getElementById('mobile-controls-btn');
  if (!mobileControlsBtn) {
    mobileControlsBtn = document.createElement('button');
    mobileControlsBtn.id = 'mobile-controls-btn';
    mobileControlsBtn.type = 'button';
    mobileControlsBtn.className = 'mobile-controls-btn';
    mobileControlsBtn.setAttribute('aria-label', 'Open simulation controls');
    mobileControlsBtn.setAttribute('aria-expanded', 'false');
  }
  mobileControlsBtn.replaceChildren();

  const mobileBtnDot = document.createElement('span');
  mobileBtnDot.className = 'mobile-controls-btn-dot';

  const mobileBtnLabel = document.createElement('span');
  mobileBtnLabel.className = 'mobile-controls-btn-label';
  mobileBtnLabel.textContent = t('mobileSettings');

  const mobileBtnSep = document.createElement('span');
  mobileBtnSep.className = 'mobile-controls-btn-sep';
  mobileBtnSep.setAttribute('aria-hidden', 'true');
  mobileBtnSep.textContent = '·';

  const mobileBtnScene = document.createElement('span');
  mobileBtnScene.className = 'mobile-controls-btn-scene';
  const currentPresetInit =
    ENVIRONMENT_PRESETS.find((e) => e.id === (state.environment || 'studio')) ||
    ENVIRONMENT_PRESETS[0];
  mobileBtnScene.textContent = getEnvDisplayName(currentPresetInit.id);

  mobileControlsBtn.appendChild(mobileBtnDot);
  mobileControlsBtn.appendChild(mobileBtnLabel);
  mobileControlsBtn.appendChild(mobileBtnSep);
  mobileControlsBtn.appendChild(mobileBtnScene);

  // Mobile quick store button
  const mobileShopBtn = document.createElement('button');
  mobileShopBtn.type = 'button';
  mobileShopBtn.className = 'mobile-quick-btn mobile-shop-btn';
  mobileShopBtn.innerHTML = `<span>${t('navShop')}</span>`;
  mobileShopBtn.setAttribute('aria-label', t('navShop'));
  mobileShopBtn.addEventListener('click', () => {
    onChange('openStore', true);
  });

  // Mobile quick terminal button
  const mobileTermBtn = document.createElement('button');
  mobileTermBtn.type = 'button';
  mobileTermBtn.className = 'mobile-quick-btn mobile-term-btn';
  mobileTermBtn.innerHTML = '<span>💻 Czat</span>';
  mobileTermBtn.setAttribute('aria-label', t('navTerminal'));
  mobileTermBtn.addEventListener('click', () => {
    onChange('openTerminal', true);
  });

  // Mobile quick personalization button
  const mobilePersBtn = document.createElement('button');
  mobilePersBtn.type = 'button';
  mobilePersBtn.className = 'mobile-quick-btn mobile-pers-btn';
  mobilePersBtn.innerHTML = `<span>${t('navOptions')}</span>`;
  mobilePersBtn.setAttribute('aria-label', t('navOptions'));
  mobilePersBtn.addEventListener('click', () => {
    onChange('openPersonalization', true);
  });

  // Mobile quick 1/2 creatures toggle button
  const mobileCreatureBtn = document.createElement('button');
  mobileCreatureBtn.type = 'button';
  mobileCreatureBtn.className = 'mobile-quick-btn mobile-creature-btn whitespace-nowrap';
  mobileCreatureBtn.innerHTML = `<span>${t('navCreatureOne')}</span>`;
  mobileCreatureBtn.setAttribute('aria-label', '1 / 2 Creatures Toggle');
  mobileCreatureBtn.addEventListener('click', () => {
    onChange('toggleCreaturesCount', true);
  });

  // Mobile quick Postcard PNG button
  const mobilePostcardBtn = document.createElement('button');
  mobilePostcardBtn.type = 'button';
  mobilePostcardBtn.className = 'mobile-quick-btn mobile-postcard-btn whitespace-nowrap';
  mobilePostcardBtn.innerHTML = `<span>${t('mobilePostcard')}</span>`;
  mobilePostcardBtn.setAttribute('aria-label', t('navPostcard'));
  mobilePostcardBtn.addEventListener('click', () => {
    onChange('capturePostcard', true);
  });

  // Mobile quick Cinema Mode button
  const mobileCinemaBtn = document.createElement('button');
  mobileCinemaBtn.type = 'button';
  mobileCinemaBtn.className = 'mobile-quick-btn mobile-cinema-btn whitespace-nowrap';
  mobileCinemaBtn.innerHTML = `<span>${t('mobileCinema')}</span>`;
  mobileCinemaBtn.setAttribute('aria-label', t('navCinema'));
  mobileCinemaBtn.addEventListener('click', () => {
    onChange('toggleCinemaMode', true);
  });

  // Mobile quick PL / EN toggle button
  const mobileLangBtn = document.createElement('button');
  mobileLangBtn.type = 'button';
  mobileLangBtn.className = 'mobile-quick-btn mobile-lang-btn font-mono whitespace-nowrap';
  mobileLangBtn.setAttribute('aria-label', 'Zmień język PL / EN');
  mobileLangBtn.addEventListener('click', () => toggleLang());

  // Mobile quick GitHub gate button
  const mobileGateBtn = document.createElement('button');
  mobileGateBtn.type = 'button';
  mobileGateBtn.className = 'mobile-quick-btn mobile-gate-btn whitespace-nowrap';
  mobileGateBtn.innerHTML = `<span>${t('navGateMobileLocked')}</span>`;
  mobileGateBtn.setAttribute('aria-label', 'Public GitHub Release Gate');
  mobileGateBtn.addEventListener('click', () => {
    onChange('openReleaseGate', true);
  });

  const mobileCommerceBtn = document.createElement('button');
  mobileCommerceBtn.type = 'button';
  mobileCommerceBtn.className = 'mobile-quick-btn mobile-commerce-btn whitespace-nowrap';
  mobileCommerceBtn.textContent = t('dockOwnerPortal');
  mobileCommerceBtn.setAttribute('aria-label', t('navOwnerPortal'));
  mobileCommerceBtn.addEventListener('click', () => {
    onChange('openCommercePortal', 'owner_setup');
  });

  mobileFloatingBar.appendChild(mobileSaltoBtn);
  mobileFloatingBar.appendChild(mobileVoiceBtn);
  mobileFloatingBar.appendChild(mobileQuantumBtn);
  mobileFloatingBar.appendChild(mobileCreatureBtn);
  mobileFloatingBar.appendChild(mobilePostcardBtn);
  mobileFloatingBar.appendChild(mobileCinemaBtn);
  mobileFloatingBar.appendChild(mobileLangBtn);
  mobileFloatingBar.appendChild(mobilePerfBtn);
  mobileFloatingBar.appendChild(mobileShopBtn);
  mobileFloatingBar.appendChild(mobileTermBtn);
  mobileFloatingBar.appendChild(mobilePersBtn);
  mobileFloatingBar.appendChild(mobileGateBtn);
  mobileFloatingBar.appendChild(mobileCommerceBtn);
  mobileFloatingBar.appendChild(mobileControlsBtn);


  // Mobile sheet drag handle bar (hidden on desktop via CSS)
  const handleWrap = document.createElement('div');
  handleWrap.className = 'mobile-sheet-handle-wrap';
  handleWrap.setAttribute('aria-hidden', 'true');
  const handleBar = document.createElement('div');
  handleBar.className = 'mobile-sheet-handle';
  handleWrap.appendChild(handleBar);
  container.appendChild(handleWrap);

  // Glass Header Bar with Title and Collapse / Expand / Close toggle
  const header = document.createElement('div');
  header.className = 'ui-header';

  const titleWrap = document.createElement('div');
  titleWrap.className = 'ui-title-wrap';

  const dot = document.createElement('span');
  dot.className = 'ui-dot';

  const title = document.createElement('span');
  title.className = 'ui-title';
  title.textContent = t('panelTitle');

  titleWrap.appendChild(dot);
  titleWrap.appendChild(title);

  const toggleBtn = document.createElement('button');
  toggleBtn.type = 'button';
  toggleBtn.className = 'ui-toggle-btn';

  function isMobileViewport() {
    return window.matchMedia('(max-width: 768px)').matches;
  }

  function syncToggleBtnLabel() {
    if (isMobileViewport()) {
      const isOpen = container.classList.contains('mobile-sheet-open');
      toggleBtn.textContent = isOpen ? t('mobileDone') : t('mobileOptions');
      toggleBtn.setAttribute('aria-expanded', String(isOpen));
      mobileControlsBtn.setAttribute('aria-expanded', String(isOpen));
    } else {
      const isCollapsed = container.classList.contains('collapsed');
      toggleBtn.textContent = isCollapsed ? t('panelExpand') : t('panelCollapse');
      toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
    }
  }

  function setMobileSheetOpen(open) {
    const isOpen = Boolean(open);
    container.classList.toggle('mobile-sheet-open', isOpen);
    mobileBackdrop.classList.toggle('active', isOpen);
    document.body.classList.toggle('mobile-sheet-active', isOpen);
    syncToggleBtnLabel();
  }

  toggleBtn.setAttribute('aria-label', 'Toggle settings panel');
  syncToggleBtnLabel();

  mobileControlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileSheetOpen(true);
  });

  mobileBackdrop.addEventListener('click', (e) => {
    e.stopPropagation();
    setMobileSheetOpen(false);
  });

  handleWrap.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobileViewport()) {
      setMobileSheetOpen(false);
    }
  });

  // Support downward swipe gesture on the drag handle / header to dismiss the bottom sheet on mobile
  let touchStartY = null;
  function onSheetTouchStart(e) {
    if (!isMobileViewport()) return;
    if (e.touches && e.touches.length === 1) {
      touchStartY = e.touches[0].clientY;
    }
  }
  function onSheetTouchEnd(e) {
    if (touchStartY === null || !isMobileViewport()) return;
    if (e.changedTouches && e.changedTouches.length === 1) {
      const deltaY = e.changedTouches[0].clientY - touchStartY;
      if (deltaY > 36) {
        setMobileSheetOpen(false);
      }
    }
    touchStartY = null;
  }
  handleWrap.addEventListener('touchstart', onSheetTouchStart, { passive: true });
  handleWrap.addEventListener('touchend', onSheetTouchEnd, { passive: true });
  header.addEventListener('touchstart', onSheetTouchStart, { passive: true });
  header.addEventListener('touchend', onSheetTouchEnd, { passive: true });

  window.addEventListener('resize', () => {
    if (!isMobileViewport() && container.classList.contains('mobile-sheet-open')) {
      setMobileSheetOpen(false);
    } else {
      syncToggleBtnLabel();
    }
  });

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (isMobileViewport()) {
      const nextOpen = !container.classList.contains('mobile-sheet-open');
      setMobileSheetOpen(nextOpen);
      return;
    }
    const isCollapsed = container.classList.toggle('collapsed');
    document.body?.classList.toggle('ui-panel-collapsed', isCollapsed);
    syncToggleBtnLabel();
  });

  header.addEventListener('click', () => {
    if (isMobileViewport()) {
      return;
    }
    if (container.classList.contains('collapsed')) {
      container.classList.remove('collapsed');
      document.body?.classList.remove('ui-panel-collapsed');
      syncToggleBtnLabel();
    }
  });

  header.appendChild(titleWrap);
  header.appendChild(toggleBtn);
  container.appendChild(header);

  // Body container that collapses smoothly
  const body = document.createElement('div');
  body.className = 'ui-body';
  container.appendChild(body);

  const sliderRefs = {};
  const colorRefs = {};
  const mobileSceneButtons = {};
  const sectionTitles = {};
  const colorLabelRefs = {};

  function addSection(titleKey) {
    const sec = document.createElement('section');
    sec.className = 'ui-section';
    const h = document.createElement('div');
    h.className = 'ui-section-title';
    h.textContent = t(titleKey);
    sectionTitles[titleKey] = h;
    sec.appendChild(h);
    body.appendChild(sec);
    return sec;
  }

  // --- Mobile-Only Section: Scene Selection inside the Bottom Sheet ---
  const mobileSceneSection = addSection('secSceneMobile');
  mobileSceneSection.classList.add('mobile-scene-section');

  const mobileSceneGrid = document.createElement('div');
  mobileSceneGrid.className = 'preset-grid mobile-scene-grid';

  for (const env of ENVIRONMENT_PRESETS) {
    const mBtn = document.createElement('button');
    mBtn.type = 'button';
    mBtn.className = 'preset-btn mobile-scene-btn';
    mBtn.setAttribute('data-env', env.id);
    mBtn.setAttribute('aria-label', `${getEnvDisplayName(env.id)} · ${env.subtitle}`);
    const isCur = (state.environment || 'studio') === env.id;
    if (isCur) {
      mBtn.classList.add('active');
      mBtn.setAttribute('aria-selected', 'true');
    } else {
      mBtn.setAttribute('aria-selected', 'false');
    }

    const mDot = document.createElement('span');
    mDot.className = 'scene-pill-dot';

    const mLabel = document.createElement('span');
    mLabel.className = 'preset-label';
    mLabel.textContent = getEnvDisplayName(env.id);

    mBtn.appendChild(mDot);
    mBtn.appendChild(mLabel);

    mBtn.addEventListener('click', () => {
      const safeEnv = sanitizeEnvId(env.id, 'studio');
      state.environment = safeEnv;
      updateEnvSelectionUI(safeEnv);
      onChange('environment', safeEnv);
    });

    mobileSceneButtons[env.id] = mBtn;
    mobileSceneGrid.appendChild(mBtn);
  }
  mobileSceneSection.appendChild(mobileSceneGrid);

  function addSlider(parent, key, labelKey, min, max, step, formatFn) {
    const row = document.createElement('div');
    row.className = 'control-row';

    const labelRow = document.createElement('div');
    labelRow.className = 'control-label-row';

    const lbl = document.createElement('span');
    lbl.className = 'control-label';
    lbl.textContent = t(labelKey);

    const valSpan = document.createElement('span');
    valSpan.className = 'control-val';
    valSpan.textContent = formatFn(state[key]);

    labelRow.appendChild(lbl);
    labelRow.appendChild(valSpan);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(state[key]);
    input.setAttribute('aria-label', t(labelKey));

    input.addEventListener('input', () => {
      const sanitized = clampNumber(input.value, min, max, state[key]);
      state[key] = sanitized;
      valSpan.textContent = formatFn(sanitized);
      onChange(key, sanitized);
    });

    row.appendChild(labelRow);
    row.appendChild(input);
    parent.appendChild(row);

    sliderRefs[key] = { input, valSpan, formatFn, lbl, labelKey };
  }

  // --- Section 1: Quick Presets ---
  const presetSection = addSection('secPresets');
  const presetGrid = document.createElement('div');
  presetGrid.className = 'preset-grid';

  for (const preset of FUR_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn';

    const pDot = document.createElement('span');
    pDot.className = 'preset-dot';
    pDot.style.background = `linear-gradient(135deg, ${preset.tipColor} 0%, ${preset.baseColor} 100%)`;

    const pLabel = document.createElement('span');
    pLabel.className = 'preset-label';
    pLabel.textContent = preset.name;

    btn.appendChild(pDot);
    btn.appendChild(pLabel);

    btn.addEventListener('click', () => {
      Object.keys(preset).forEach((k) => {
        if (k === 'name') return;
        state[k] = preset[k];
        if (sliderRefs[k]) {
          sliderRefs[k].input.value = String(preset[k]);
          sliderRefs[k].valSpan.textContent = sliderRefs[k].formatFn(preset[k]);
        }
        if (colorRefs[k]) {
          colorRefs[k].value = preset[k];
        }
        onChange(k, preset[k]);
      });
    });
    presetGrid.appendChild(btn);
  }
  presetSection.appendChild(presetGrid);

  // --- Section 1.5: Empathetic Expression & Smile (NeuroSmile Rig) ---
  const smileSection = addSection('secSmile');

  const EXPRESSION_PRESETS = [
    {
      id: 'beamingJoy',
      name: 'Promienna Radość',
      nameEn: 'Beaming Joy',
      color: '#ff6b95',
      width: 1.85,
      joy: 1.0,
      liveliness: 1.0
    },
    {
      id: 'empathetic',
      name: 'Empatyczny',
      nameEn: 'Empathetic',
      color: '#a78bfa',
      width: 1.48,
      joy: 0.88,
      liveliness: 0.92
    },
    {
      id: 'sweetPurr',
      name: 'Słodki Mruk',
      nameEn: 'Sweet Purr',
      color: '#38bdf8',
      width: 1.60,
      joy: 0.95,
      liveliness: 0.95
    },
    {
      id: 'playful',
      name: 'Figlarny',
      nameEn: 'Playful',
      color: '#facc15',
      width: 1.70,
      joy: 0.92,
      liveliness: 1.0
    },
    {
      id: 'cozyResting',
      name: 'Spokojny',
      nameEn: 'Cozy Calm',
      color: '#f472b6',
      width: 1.30,
      joy: 0.65,
      liveliness: 0.70
    }
  ];

  const exprGrid = document.createElement('div');
  exprGrid.className = 'preset-grid expression-grid';

  const exprButtons = {};

  for (const exp of EXPRESSION_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn expression-btn';
    btn.setAttribute('data-expr', exp.id);
    if ((state.expressionPreset || 'beamingJoy') === exp.id) {
      btn.classList.add('active');
    }

    const dot = document.createElement('span');
    dot.className = 'preset-dot';
    dot.style.background = exp.color;

    const label = document.createElement('span');
    label.className = 'preset-label';
    label.textContent = getLang() === 'en' ? exp.nameEn : exp.name;

    btn.appendChild(dot);
    btn.appendChild(label);

    btn.addEventListener('click', () => {
      Object.values(exprButtons).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.expressionPreset = exp.id;
      state.smileWidth = exp.width;
      state.smileJoy = exp.joy;
      state.smileLiveliness = exp.liveliness;
      if (sliderRefs.smileWidth) {
        sliderRefs.smileWidth.input.value = String(exp.width);
        sliderRefs.smileWidth.valSpan.textContent = sliderRefs.smileWidth.formatFn(exp.width);
      }
      if (sliderRefs.smileJoy) {
        sliderRefs.smileJoy.input.value = String(exp.joy);
        sliderRefs.smileJoy.valSpan.textContent = sliderRefs.smileJoy.formatFn(exp.joy);
      }
      if (sliderRefs.smileLiveliness) {
        sliderRefs.smileLiveliness.input.value = String(exp.liveliness);
        sliderRefs.smileLiveliness.valSpan.textContent = sliderRefs.smileLiveliness.formatFn(exp.liveliness);
      }
      onChange('expressionPreset', exp.id);
    });

    exprButtons[exp.id] = btn;
    exprGrid.appendChild(btn);
  }
  smileSection.appendChild(exprGrid);

  addSlider(
    smileSection,
    'smileWidth',
    'smileWidth',
    1.0,
    2.2,
    0.02,
    (v) => `${Math.round(v * 100)}% (${v >= 1.4 ? t('smileWideDesc') : t('smileSoftDesc')})`
  );

  addSlider(
    smileSection,
    'smileJoy',
    'smileJoy',
    0.0,
    1.0,
    0.02,
    (v) => `${Math.round(v * 100)}%`
  );

  addSlider(
    smileSection,
    'smileLiveliness',
    'smileLiveliness',
    0.0,
    1.0,
    0.02,
    (v) => `${Math.round(v * 100)}% (${t('smileBreathUnit')})`
  );

  const giggleActionBtn = document.createElement('button');
  giggleActionBtn.type = 'button';
  giggleActionBtn.className = 'action-pill-btn smile-giggle-btn';
  giggleActionBtn.textContent = t('btnGiggle');
  giggleActionBtn.setAttribute('aria-label', t('btnGiggle'));
  giggleActionBtn.addEventListener('click', () => {
    onChange('triggerSmileGiggle', true);
  });
  smileSection.appendChild(giggleActionBtn);

  // --- Section 1.8: Acrobatics & Somersaults ("Salta i Ruch w Przestrzeni") ---
  const saltoSection = addSection('secAcrobatics');

  const acrobaticGrid = document.createElement('div');
  acrobaticGrid.className = 'preset-grid acrobatic-grid';

  const ACROBATIC_MOVES = [
    { id: 'frontflip', name: '🤸‍♂️ Salto w Przód', nameEn: '🤸‍♂️ Front Flip', desc: 'Frontflip 360°' },
    { id: 'backflip', name: '🤸‍♀️ Salto w Tył', nameEn: '🤸‍♀️ Back Flip', desc: 'Backflip 360°' },
    { id: 'corkscrew', name: '🌀 Kosmiczny Piruet', nameEn: '🌀 Cosmic Spin', desc: 'Zero-G 360°' },
    { id: 'starDance', name: '⭐ Taniec z Gwiazdą', nameEn: '⭐ Star Dance', desc: 'Star Leap' }
  ];
  const acrobaticBtnMap = {};

  ACROBATIC_MOVES.forEach((m) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-btn acrobatic-btn';
    btn.textContent = getLang() === 'en' ? m.nameEn : m.name;
    btn.setAttribute('aria-label', `${m.name} · ${m.desc}`);
    btn.addEventListener('click', () => {
      onChange('triggerSalto', m.id);
    });
    acrobaticBtnMap[m.id] = { btn, m };
    acrobaticGrid.appendChild(btn);
  });
  saltoSection.appendChild(acrobaticGrid);

  const saltoTip = document.createElement('div');
  saltoTip.className = 'salto-tip-note';
  saltoTip.style.fontSize = '12px';
  saltoTip.style.color = '#7dd3fc';
  saltoTip.style.marginTop = '6px';
  saltoTip.style.padding = '4px 8px';
  saltoTip.style.background = 'rgba(56, 189, 248, 0.1)';
  saltoTip.style.borderRadius = '8px';
  saltoTip.textContent = t('saltoTip');
  saltoSection.appendChild(saltoTip);

  // --- Section 2: Coat Materials (Geometry & Clumping) ---
  const geoSection = addSection('secCoat');

  const engineModeRow = document.createElement('div');
  engineModeRow.className = 'dpr-selector-row engine-mode-row';

  const gpuFurModeBtn = document.createElement('button');
  gpuFurModeBtn.type = 'button';
  gpuFurModeBtn.className = 'dpr-pill-btn engine-mode-btn';
  gpuFurModeBtn.textContent = t('btnWebGPU');
  gpuFurModeBtn.setAttribute('aria-label', t('btnWebGPU'));

  const webglModeBtn = document.createElement('button');
  webglModeBtn.type = 'button';
  webglModeBtn.className = 'dpr-pill-btn engine-mode-btn';
  webglModeBtn.textContent = t('btnWebGL');
  webglModeBtn.setAttribute('aria-label', t('btnWebGL'));

  engineModeRow.appendChild(gpuFurModeBtn);
  engineModeRow.appendChild(webglModeBtn);
  geoSection.appendChild(engineModeRow);

  addSlider(
    geoSection,
    'furLength',
    'furLength',
    0.06,
    0.80,
    0.01,
    (v) => `${(v * 2.0).toFixed(2)}" (${Math.round(v * 50.8)} mm)`
  );
  addSlider(
    geoSection,
    'furDensity',
    'furDensity',
    0.12,
    1.0,
    0.01,
    (v) =>
      state.gpuFurEnabled
        ? `${Math.round(v * 100)}% (${Math.round(v * 60)}k)`
        : `${Math.round(v * 100)}% (WebGL)`
  );
  addSlider(
    geoSection,
    'curliness',
    'curliness',
    0.0,
    1.0,
    0.01,
    (v) => `${Math.round(v * 100)}%`
  );
  addSlider(
    geoSection,
    'clumping',
    'clumping',
    0.0,
    1.0,
    0.01,
    (v) => `${Math.round(v * 100)}%`
  );

  // --- Section 2.5: Multiverse & Living Organism Controls ---
  const multiverseSection = addSection('secMultiverse');

  const hairLabel = document.createElement('div');
  hairLabel.className = 'control-label';
  hairLabel.textContent = t('hairstyleLabel');
  hairLabel.style.marginBottom = '6px';
  multiverseSection.appendChild(hairLabel);

  const HAIRSTYLES = [
    { id: 0, name: 'Jedwabny Pływ', nameEn: 'Silky Flow', desc: 'Natural soft fluff' },
    { id: 1, name: 'Korona Gwiazd', nameEn: 'Star Crown', desc: 'Radial spiky coiffure' },
    { id: 2, name: 'Kosmiczny Puch', nameEn: 'Cosmic Puff', desc: 'Spherical cloud volume' },
    { id: 3, name: 'Kwantowy Gład', nameEn: 'Quantum Sleek', desc: 'Zero-G drift coat' }
  ];

  const hairGrid = document.createElement('div');
  hairGrid.className = 'hairstyle-grid';
  let activeHairId = 0;
  const hairButtons = {};

  HAIRSTYLES.forEach((h) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dpr-pill-btn hairstyle-btn' + (h.id === 0 ? ' active' : '');
    btn.textContent = getLang() === 'en' ? h.nameEn : h.name;
    btn.setAttribute('aria-label', `${h.name} - ${h.desc}`);
    btn.addEventListener('click', () => {
      Object.values(hairButtons).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeHairId = h.id;
      onChange('hairstyle', h.id);
    });
    hairButtons[h.id] = btn;
    hairGrid.appendChild(btn);
  });
  multiverseSection.appendChild(hairGrid);

  // Plasmo-Chromatic Finish Toggle
  let plasmaActive = false;
  const plasmaBtn = document.createElement('button');
  plasmaBtn.type = 'button';
  plasmaBtn.className = 'action-pill-btn plasma-mode-btn';
  plasmaBtn.textContent = t('plasmaOff');
  plasmaBtn.addEventListener('click', () => {
    plasmaActive = !plasmaActive;
    plasmaBtn.textContent = plasmaActive ? t('plasmaOn') : t('plasmaOff');
    plasmaBtn.classList.toggle('active', plasmaActive);
    onChange('plasmaMode', plasmaActive);
  });
  multiverseSection.appendChild(plasmaBtn);

  // Sleep / Wake Mode Toggle
  let isSleepingMode = false;
  const sleepToggleBtn = document.createElement('button');
  sleepToggleBtn.type = 'button';
  sleepToggleBtn.className = 'action-pill-btn sleep-toggle-btn';
  sleepToggleBtn.textContent = t('sleepOff');
  sleepToggleBtn.addEventListener('click', () => {
    isSleepingMode = !isSleepingMode;
    sleepToggleBtn.textContent = isSleepingMode ? t('sleepOn') : t('sleepOff');
    sleepToggleBtn.classList.toggle('active', isSleepingMode);
    onChange('toggleSleep', isSleepingMode);
  });
  multiverseSection.appendChild(sleepToggleBtn);

  // Advance Cosmic Epoch button
  let customEpochName = null;
  const epochBtn = document.createElement('button');
  epochBtn.type = 'button';
  epochBtn.className = 'action-pill-btn epoch-advance-btn';
  epochBtn.textContent = t('epochDefaultBtn');
  epochBtn.addEventListener('click', () => {
    onChange('advanceEpoch', true);
  });
  multiverseSection.appendChild(epochBtn);

  // Toggle Cosmic Companion button
  let companionActive = true;
  const companionBtn = document.createElement('button');
  companionBtn.type = 'button';
  companionBtn.className = 'action-pill-btn companion-toggle-btn active';
  companionBtn.textContent = t('companionOn');
  companionBtn.addEventListener('click', () => {
    companionActive = !companionActive;
    companionBtn.textContent = companionActive ? t('companionOn') : t('companionOff');
    companionBtn.classList.toggle('active', companionActive);
    onChange('toggleCompanion', companionActive);
  });
  multiverseSection.appendChild(companionBtn);

  // --- Section 3: Physical Hair Shading ---
  const shadingSection = addSection('secShading');

  const colorGrid = document.createElement('div');
  colorGrid.className = 'color-grid';

  function addColorPicker(key, labelKey) {
    const cell = document.createElement('label');
    cell.className = 'color-cell';

    const span = document.createElement('span');
    span.textContent = t(labelKey);

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = sanitizeHexColor(state[key], '#ff9ec7');
    picker.setAttribute('aria-label', t(labelKey));

    picker.addEventListener('input', () => {
      const safeColor = sanitizeHexColor(picker.value, state[key]);
      state[key] = safeColor;
      onChange(key, safeColor);
    });

    cell.appendChild(span);
    cell.appendChild(picker);
    colorGrid.appendChild(cell);
    colorRefs[key] = picker;
    colorLabelRefs[labelKey] = { span, picker };
  }

  addColorPicker('baseColor', 'baseColor');
  addColorPicker('tipColor', 'tipColor');
  shadingSection.appendChild(colorGrid);

  addSlider(
    shadingSection,
    'roughness',
    'roughness',
    0.06,
    0.95,
    0.01,
    (v) => v.toFixed(2)
  );
  addSlider(
    shadingSection,
    'specular',
    'specular',
    0.0,
    2.0,
    0.02,
    (v) => v.toFixed(2)
  );

  // --- Section 4: Studio Lighting & Wind ---
  const lightSection = addSection('secLighting');

  const keyColorCell = document.createElement('label');
  keyColorCell.className = 'color-cell';
  keyColorCell.style.marginBottom = '9px';

  const keyColorSpan = document.createElement('span');
  keyColorSpan.textContent = t('keyColor');

  const keyColorPicker = document.createElement('input');
  keyColorPicker.type = 'color';
  keyColorPicker.value = sanitizeHexColor(state.keyColor, '#fff7ed');
  keyColorPicker.setAttribute('aria-label', t('keyColor'));

  keyColorPicker.addEventListener('input', () => {
    const safeColor = sanitizeHexColor(keyColorPicker.value, state.keyColor || '#fff7ed');
    state.keyColor = safeColor;
    onChange('keyColor', safeColor);
  });

  keyColorCell.appendChild(keyColorSpan);
  keyColorCell.appendChild(keyColorPicker);
  lightSection.appendChild(keyColorCell);
  colorRefs.keyColor = keyColorPicker;
  colorLabelRefs.keyColor = { span: keyColorSpan, picker: keyColorPicker };

  addSlider(
    lightSection,
    'lightAngle',
    'lightAngle',
    -180,
    180,
    1,
    (v) => `${Math.round(v)}°`
  );
  addSlider(
    lightSection,
    'lightIntensity',
    'lightIntensity',
    0.2,
    2.5,
    0.05,
    (v) => v.toFixed(2)
  );
  addSlider(
    lightSection,
    'rimIntensity',
    'rimIntensity',
    0.0,
    2.5,
    0.05,
    (v) => v.toFixed(2)
  );
  addSlider(
    lightSection,
    'windStrength',
    'windStrength',
    0.0,
    2.5,
    0.05,
    (v) => v.toFixed(2)
  );

  // --- Section 5: Performance & 60 FPS Mobile Optimization ---
  const perfSection = addSection('secPerformance');

  let perfModeActive = false;
  const perfModeBtn = document.createElement('button');
  perfModeBtn.type = 'button';
  perfModeBtn.className = 'action-pill-btn perf-toggle-btn';
  perfModeBtn.textContent = t('perfModeOff');
  perfModeBtn.setAttribute('aria-label', t('perfModeOff'));

  function updatePerfModeUI(active) {
    perfModeActive = Boolean(active);
    perfModeBtn.textContent = perfModeActive ? t('perfModeOn') : t('perfModeOff');
    perfModeBtn.classList.toggle('active', perfModeActive);
    topPerfPill.classList.toggle('active', perfModeActive);
    if (topPerfPill.querySelector('.scene-pill-label')) {
      topPerfPill.querySelector('.scene-pill-label').textContent = perfModeActive ? t('navPerfOn') : t('navPerf');
    }
    mobilePerfBtn.classList.toggle('active', perfModeActive);
  }

  perfModeBtn.addEventListener('click', () => {
    const next = !perfModeActive;
    updatePerfModeUI(next);
    onChange('togglePerformanceMode', next);
  });
  perfSection.appendChild(perfModeBtn);

  mobilePerfBtn.addEventListener('click', () => {
    const next = !perfModeActive;
    updatePerfModeUI(next);
    onChange('togglePerformanceMode', next);
  });

  topPerfPill.addEventListener('click', () => {
    const next = !perfModeActive;
    updatePerfModeUI(next);
    onChange('togglePerformanceMode', next);
  });

  const perfNote = document.createElement('div');
  perfNote.className = 'salto-tip-note';
  perfNote.style.fontSize = '12px';
  perfNote.style.color = '#fef08a';
  perfNote.style.marginTop = '4px';
  perfNote.style.marginBottom = '8px';
  perfNote.style.padding = '4px 8px';
  perfNote.style.background = 'rgba(250, 204, 21, 0.12)';
  perfNote.style.borderRadius = '8px';
  perfNote.textContent = t('perfNote');
  perfSection.appendChild(perfNote);

  let recordModeActive = false;
  const recordBtn = document.createElement('button');
  recordBtn.type = 'button';
  recordBtn.className = 'action-btn perf-toggle-btn';
  recordBtn.textContent = t('recordOff');
  recordBtn.setAttribute('aria-label', t('recordOff'));

  recordBtn.addEventListener('click', () => {
    recordModeActive = !recordModeActive;
    recordBtn.textContent = recordModeActive ? t('recordOn') : t('recordOff');
    recordBtn.classList.toggle('active', recordModeActive);
    onChange('toggleRecordMode', recordModeActive);
  });
  perfSection.appendChild(recordBtn);

  const dprRow = document.createElement('div');
  dprRow.className = 'dpr-selector-row';

  const dprOptions = [
    { labelKey: 'dprFast', val: '1x' },
    { labelStatic: '1.5x', val: '1.5x' },
    { labelKey: 'dprRetina', val: '2x' }
  ];
  const dprButtons = {};

  dprOptions.forEach((opt) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'dpr-pill-btn';
    btn.textContent = opt.labelKey ? t(opt.labelKey) : opt.labelStatic;
    if (opt.val === '2x') btn.classList.add('active');
    btn.addEventListener('click', () => {
      Object.values(dprButtons).forEach(({ btn: b }) => b.classList.remove('active'));
      btn.classList.add('active');
      onChange('setDPR', opt.val);
    });
    dprButtons[opt.val] = { btn, opt };
    dprRow.appendChild(btn);
  });
  perfSection.appendChild(dprRow);

  let autoGuardActive = true;
  const autoGuardBtn = document.createElement('button');
  autoGuardBtn.type = 'button';
  autoGuardBtn.className = 'action-btn active';
  autoGuardBtn.textContent = t('autoGuardOn');
  autoGuardBtn.addEventListener('click', () => {
    autoGuardActive = !autoGuardActive;
    autoGuardBtn.textContent = autoGuardActive ? t('autoGuardOn') : t('autoGuardOff');
    autoGuardBtn.classList.toggle('active', autoGuardActive);
    onChange('toggleAutoFPSGuard', autoGuardActive);
  });
  perfSection.appendChild(autoGuardBtn);


  // --- Section 6: AR Camera Controls (Active only in AR Mode) ---
  const arSection = addSection('secAR');
  arSection.className = 'ui-section ar-section';
  arSection.style.display = (state.environment === 'ar') ? 'block' : 'none';

  const arControlsWrap = document.createElement('div');
  arControlsWrap.className = 'ar-controls-wrap';

  const arStatusRow = document.createElement('div');
  arStatusRow.className = 'ar-status-row';

  const arStatusDot = document.createElement('span');
  arStatusDot.className = 'ar-status-dot';

  const arStatusText = document.createElement('span');
  arStatusText.className = 'ar-status-text';
  arStatusText.textContent = t('arReady');

  arStatusRow.appendChild(arStatusDot);
  arStatusRow.appendChild(arStatusText);
  arControlsWrap.appendChild(arStatusRow);

  const arPlaneRow = document.createElement('div');
  arPlaneRow.className = 'ar-plane-row';

  const arPlaneInfo = document.createElement('div');
  arPlaneInfo.className = 'ar-plane-info';

  const arPlaneDot = document.createElement('span');
  arPlaneDot.className = 'ar-plane-dot';

  const arPlaneText = document.createElement('span');
  arPlaneText.className = 'ar-plane-text';
  arPlaneText.textContent = t('arDetecting');

  arPlaneInfo.appendChild(arPlaneDot);
  arPlaneInfo.appendChild(arPlaneText);

  const arPlaneBadge = document.createElement('span');
  arPlaneBadge.className = 'ar-plane-badge';
  arPlaneBadge.textContent = '0 pkt';

  arPlaneRow.appendChild(arPlaneInfo);
  arPlaneRow.appendChild(arPlaneBadge);
  arControlsWrap.appendChild(arPlaneRow);

  const arLightRow = document.createElement('div');
  arLightRow.className = 'ar-plane-row';

  const arLightInfo = document.createElement('div');
  arLightInfo.className = 'ar-plane-info';

  const arLightDot = document.createElement('span');
  arLightDot.className = 'ar-plane-dot';
  arLightDot.style.background = '#fffdf7';
  arLightDot.style.boxShadow = '0 0 6px rgba(253, 224, 71, 0.8)';

  const arLightText = document.createElement('span');
  arLightText.className = 'ar-plane-text';
  arLightText.textContent = t('arLightSample');

  arLightInfo.appendChild(arLightDot);
  arLightInfo.appendChild(arLightText);

  const arLightBadge = document.createElement('span');
  arLightBadge.className = 'ar-plane-badge';
  arLightBadge.textContent = '#fffdf7';

  arLightRow.appendChild(arLightInfo);
  arLightRow.appendChild(arLightBadge);
  arControlsWrap.appendChild(arLightRow);

  const arActionRow = document.createElement('div');
  arActionRow.className = 'action-row';

  let tapPlaceActive = true;
  const tapPlaceBtn = document.createElement('button');
  tapPlaceBtn.type = 'button';
  tapPlaceBtn.className = 'action-btn active';
  tapPlaceBtn.textContent = t('arTapOn');
  tapPlaceBtn.addEventListener('click', () => {
    tapPlaceActive = !tapPlaceActive;
    tapPlaceBtn.textContent = tapPlaceActive ? t('arTapOn') : t('arTapOff');
    tapPlaceBtn.classList.toggle('active', tapPlaceActive);
    onChange('arToggleTapPlace', tapPlaceActive);
  });

  let lightEstActive = true;
  const lightEstBtn = document.createElement('button');
  lightEstBtn.type = 'button';
  lightEstBtn.className = 'action-btn active';
  lightEstBtn.textContent = t('arLightOn');
  lightEstBtn.addEventListener('click', () => {
    lightEstActive = !lightEstActive;
    lightEstBtn.textContent = lightEstActive ? t('arLightOn') : t('arLightOff');
    lightEstBtn.classList.toggle('active', lightEstActive);
    onChange('arToggleLightEst', lightEstActive);
  });

  const resetPosBtn = document.createElement('button');
  resetPosBtn.type = 'button';
  resetPosBtn.className = 'action-btn';
  resetPosBtn.textContent = t('arReset');
  resetPosBtn.addEventListener('click', () => {
    onChange('arResetPosition', true);
  });

  arActionRow.appendChild(tapPlaceBtn);
  arActionRow.appendChild(lightEstBtn);
  arActionRow.appendChild(resetPosBtn);
  arControlsWrap.appendChild(arActionRow);

  const arBtnRow = document.createElement('div');
  arBtnRow.className = 'action-row';

  const mirrorBtn = document.createElement('button');
  mirrorBtn.type = 'button';
  mirrorBtn.className = 'action-btn';
  mirrorBtn.textContent = t('arMirrorOn');
  mirrorBtn.addEventListener('click', () => {
    onChange('arToggleMirror', true);
  });

  const flipBtn = document.createElement('button');
  flipBtn.type = 'button';
  flipBtn.className = 'action-btn';
  flipBtn.textContent = t('arFlipCam');
  flipBtn.addEventListener('click', () => {
    onChange('arFlipCamera', true);
  });

  arBtnRow.appendChild(mirrorBtn);
  arBtnRow.appendChild(flipBtn);
  arControlsWrap.appendChild(arBtnRow);
  arSection.appendChild(arControlsWrap);

  let arMirroredState = true;

  function updateGPUFurModeUI(isGpuFur) {
    const enabled = Boolean(isGpuFur);
    state.gpuFurEnabled = enabled;

    topGpuFurPill.classList.toggle('active', enabled);
    topGpuFurPill.setAttribute('aria-pressed', String(enabled));
    topGpuLabel.textContent = enabled ? t('navGpuOn') : t('navGpuOff');

    webglModeBtn.classList.toggle('active', !enabled);
    webglModeBtn.setAttribute('aria-pressed', String(!enabled));
    gpuFurModeBtn.classList.toggle('active', enabled);
    gpuFurModeBtn.setAttribute('aria-pressed', String(enabled));

    if (sliderRefs.furDensity) {
      sliderRefs.furDensity.valSpan.textContent = sliderRefs.furDensity.formatFn(state.furDensity);
    }
  }

  topGpuFurPill.addEventListener('click', () => {
    const next = !state.gpuFurEnabled;
    updateGPUFurModeUI(next);
    onChange('toggleGPUFur', next);
  });

  webglModeBtn.addEventListener('click', () => {
    if (state.gpuFurEnabled) {
      updateGPUFurModeUI(false);
      onChange('toggleGPUFur', false);
    }
  });

  gpuFurModeBtn.addEventListener('click', () => {
    if (!state.gpuFurEnabled) {
      updateGPUFurModeUI(true);
      onChange('toggleGPUFur', true);
    }
  });

  updateGPUFurModeUI(Boolean(state.gpuFurEnabled));

  function updateEnvSelectionUI(activeId) {
    const safeId = sanitizeEnvId(activeId, 'studio');
    Object.keys(sceneButtons).forEach((id) => {
      const isSel = id === safeId;
      sceneButtons[id].classList.toggle('active', isSel);
      sceneButtons[id].setAttribute('aria-selected', String(isSel));
    });
    Object.keys(mobileSceneButtons).forEach((id) => {
      const isSel = id === safeId;
      mobileSceneButtons[id].classList.toggle('active', isSel);
      mobileSceneButtons[id].setAttribute('aria-selected', String(isSel));
    });
    const matchedPreset = ENVIRONMENT_PRESETS.find((e) => e.id === safeId);
    if (matchedPreset && mobileBtnScene) {
      mobileBtnScene.textContent = getEnvDisplayName(matchedPreset.id);
    }
    if (arSection) {
      arSection.style.display = safeId === 'ar' ? 'block' : 'none';
    }
  }

  function updateCreaturesToggleUI(count) {
    const isTwo = Number(count) === 2;
    topCreaturePill.classList.toggle('active', isTwo);
    topCreaturePill.setAttribute('aria-pressed', String(isTwo));
    topCreatureLabel.textContent = isTwo ? t('navCreatureTwo') : t('navCreatureOne');

    const mSpan = mobileCreatureBtn.querySelector('span');
    if (mSpan) mSpan.textContent = isTwo ? t('navCreatureTwo') : t('navCreatureOne');
    mobileCreatureBtn.classList.toggle('active', isTwo);
  }

  function syncPublicPolicyUI() {
    const shopOpen = publicReleasePolicy.isFeatureUnlocked('shopWarehouse');
    const termOpen = publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge');
    const anyUnlocked = !publicReleasePolicy.isPublicLockActive();

    topShopPill.style.display = shopOpen ? '' : 'none';
    mobileShopBtn.style.display = shopOpen ? '' : 'none';

    topTerminalPill.style.display = termOpen ? '' : 'none';
    mobileTermBtn.style.display = termOpen ? '' : 'none';

    topPersonalizationPill.style.display = anyUnlocked ? '' : 'none';
    mobilePersBtn.style.display = anyUnlocked ? '' : 'none';
    topGuidePill.style.display = anyUnlocked ? '' : 'none';

    topReleaseGatePill.classList.toggle('is-locked', !anyUnlocked);
    topReleaseGatePill.classList.toggle('is-preview', anyUnlocked);
    topGateLabel.textContent = anyUnlocked ? t('navGateOwner') : t('navGateLocked');

    const mGateSpan = mobileGateBtn.querySelector('span');
    if (mGateSpan) mGateSpan.textContent = anyUnlocked ? t('navGateMobileOwner') : t('navGateMobileLocked');

    updateCreaturesToggleUI(publicReleasePolicy.getCreaturesCount());
  }

  function applyLanguageUI(lang = getLang()) {
    const isEn = lang === 'en';
    btnLangPl.classList.toggle('active', !isEn);
    btnLangPl.setAttribute('aria-pressed', String(!isEn));
    btnLangEn.classList.toggle('active', isEn);
    btnLangEn.setAttribute('aria-pressed', String(isEn));
    mobileLangBtn.innerHTML = `<span>${isEn ? '🌐 EN' : '🌐 PL'}</span>`;

    // Sync top page-nav links & wider menu toggle button
    const pageNav = document.getElementById('page-nav');
    if (pageNav) {
      const links = pageNav.querySelectorAll('a.nav-pill');
      if (links[0]) links[0].textContent = t('pageNavFur');
      if (links[1]) links[1].textContent = t('pageNavGrass');
    }
    if (widerMenuToggleBtn) {
      widerMenuToggleBtn.textContent = isWiderMenuOpen ? t('widerMenuOpen') : t('widerMenuClosed');
      widerMenuToggleBtn.setAttribute('aria-label', isWiderMenuOpen ? t('widerMenuOpen') : t('widerMenuClosed'));
    }

    // Scene pills (desktop + mobile)
    for (const env of ENVIRONMENT_PRESETS) {
      const envName = getEnvDisplayName(env.id, lang);
      const desktopLbl = sceneButtons[env.id]?.querySelector('.scene-pill-label');
      if (desktopLbl) desktopLbl.textContent = envName;
      const mobileLbl = mobileSceneButtons[env.id]?.querySelector('.preset-label');
      if (mobileLbl) mobileLbl.textContent = envName;
    }

    // Top bar pills
    topSaltoPill.querySelector('.scene-pill-label').textContent = t('navSalto');
    topQuantumPill.querySelector('.scene-pill-label').textContent = t('navQuantum');
    if (topVoicePill) {
      const vLbl = topVoicePill.querySelector('.scene-pill-label');
      if (vLbl) {
        vLbl.textContent = lastVoiceSnapshot
          ? `🎙️ Lvl ${lastVoiceSnapshot.level}: ${lastVoiceSnapshot.levelTitle}`
          : t('navSpeech');
      }
    }
    topPostcardPill.querySelector('.scene-pill-label').textContent = t('navPostcard');
    topCinemaPill.querySelector('.scene-pill-label').textContent = t('navCinema');
    topWelcomePill.querySelector('.scene-pill-label').textContent = t('navDemo');
    topShortcutsPill.querySelector('.scene-pill-label').textContent = t('navShortcuts');
    topShopPill.querySelector('.scene-pill-label').textContent = t('navShop');
    topTerminalPill.querySelector('.scene-pill-label').textContent = t('navTerminal');
    topPersonalizationPill.querySelector('.scene-pill-label').textContent = t('navOptions');
    topGuidePill.querySelector('.scene-pill-label').textContent = t('navGuide');
    topCommerceLabel.textContent = t('navOwnerPortal');

    // Mobile quick bar labels
    mobileBtnLabel.textContent = t('mobileSettings');
    mobileSaltoBtn.innerHTML = `<span>${t('mobileSalto')}</span>`;
    mobileVoiceBtn.innerHTML = `<span>${t('mobileVoice')}</span>`;
    mobileQuantumBtn.innerHTML = `<span>${t('mobileQuantum')}</span>`;
    mobilePostcardBtn.innerHTML = `<span>${t('mobilePostcard')}</span>`;
    mobileCinemaBtn.innerHTML = `<span>${t('mobileCinema')}</span>`;
    mobileShopBtn.innerHTML = `<span>${t('navShop')}</span>`;
    mobilePersBtn.innerHTML = `<span>${t('navOptions')}</span>`;
    mobileCommerceBtn.textContent = t('dockOwnerPortal');

    // Side panel title & section headers
    title.textContent = t('panelTitle');
    syncToggleBtnLabel();
    Object.entries(sectionTitles).forEach(([k, h]) => {
      h.textContent = t(k);
    });

    // Sliders & labels
    Object.values(sliderRefs).forEach((ref) => {
      if (ref.lbl && ref.labelKey) {
        ref.lbl.textContent = t(ref.labelKey);
        ref.input.setAttribute('aria-label', t(ref.labelKey));
        ref.valSpan.textContent = ref.formatFn(state[Object.keys(sliderRefs).find((k) => sliderRefs[k] === ref)]);
      }
    });
    Object.entries(colorLabelRefs).forEach(([k, ref]) => {
      ref.span.textContent = t(k);
      ref.picker.setAttribute('aria-label', t(k));
    });

    // Presets & dynamic buttons
    EXPRESSION_PRESETS.forEach((exp) => {
      const lbl = exprButtons[exp.id]?.querySelector('.preset-label');
      if (lbl) lbl.textContent = isEn ? exp.nameEn : exp.name;
    });
    giggleActionBtn.textContent = t('btnGiggle');
    Object.values(acrobaticBtnMap).forEach(({ btn, m }) => {
      btn.textContent = isEn ? m.nameEn : m.name;
    });
    saltoTip.textContent = t('saltoTip');

    gpuFurModeBtn.textContent = t('btnWebGPU');
    webglModeBtn.textContent = t('btnWebGL');
    hairLabel.textContent = t('hairstyleLabel');
    HAIRSTYLES.forEach((h) => {
      if (hairButtons[h.id]) hairButtons[h.id].textContent = isEn ? h.nameEn : h.name;
    });
    plasmaBtn.textContent = plasmaActive ? t('plasmaOn') : t('plasmaOff');
    sleepToggleBtn.textContent = isSleepingMode ? t('sleepOn') : t('sleepOff');
    epochBtn.textContent = customEpochName ? `${t('epochBtnPrefix')}${customEpochName}` : t('epochDefaultBtn');
    companionBtn.textContent = companionActive ? t('companionOn') : t('companionOff');

    updatePerfModeUI(perfModeActive);
    perfNote.textContent = t('perfNote');
    recordBtn.textContent = recordModeActive ? t('recordOn') : t('recordOff');
    Object.values(dprButtons).forEach(({ btn, opt }) => {
      if (opt.labelKey) btn.textContent = t(opt.labelKey);
    });
    autoGuardBtn.textContent = autoGuardActive ? t('autoGuardOn') : t('autoGuardOff');

    tapPlaceBtn.textContent = tapPlaceActive ? t('arTapOn') : t('arTapOff');
    lightEstBtn.textContent = lightEstActive ? t('arLightOn') : t('arLightOff');
    resetPosBtn.textContent = t('arReset');
    mirrorBtn.textContent = arMirroredState ? t('arMirrorOn') : t('arMirrorOff');
    flipBtn.textContent = t('arFlipCam');
    if (arStatusText.textContent === 'Gotowy na kamerę AR' || arStatusText.textContent === 'AR Camera ready') {
      arStatusText.textContent = t('arReady');
    }

    updateEnvSelectionUI(state.environment || 'studio');
    updateGPUFurModeUI(Boolean(state.gpuFurEnabled));
    syncPublicPolicyUI();
  }

  applyLanguageUI(getLang());
  subscribeLang(applyLanguageUI);
  publicReleasePolicy.subscribe(syncPublicPolicyUI);

  return {
    syncUI() {
      Object.keys(sliderRefs).forEach((k) => {
        sliderRefs[k].input.value = String(state[k]);
        sliderRefs[k].valSpan.textContent = sliderRefs[k].formatFn(state[k]);
      });
      Object.keys(colorRefs).forEach((k) => {
        colorRefs[k].value = state[k];
      });
      updateEnvSelectionUI(state.environment || 'studio');
      updateGPUFurModeUI(Boolean(state.gpuFurEnabled));
    },
    setGPUFurEnabled(enabled) {
      updateGPUFurModeUI(Boolean(enabled));
    },
    setActiveEnvironment(envId) {
      const safeEnv = sanitizeEnvId(envId, 'studio');
      state.environment = safeEnv;
      updateEnvSelectionUI(safeEnv);
    },
    setARStatus(statusText, isLive) {
      arStatusText.textContent = String(statusText || '');
      arStatusDot.classList.toggle('live', Boolean(isLive));
    },
    setARPlaneStatus(surfaceType, planeY, confidence, featureCount) {
      const confPct = Math.round((confidence || 0.9) * 100);
      arPlaneText.textContent = `${surfaceType} (${confPct}% ${t('arConfSuffix')})`;
      arPlaneBadge.textContent = `${featureCount || 0} pkt`;
    },
    setARLightStatus(lightInfo) {
      if (!lightInfo) return;
      const safeHex = sanitizeHexColor(lightInfo.keyColor, '#fffdf7');
      if (lightInfo.isManualReset) {
        arLightDot.style.background = '#94a3b8';
        arLightDot.style.boxShadow = 'none';
        arLightText.textContent = t('arLightManual');
        arLightBadge.textContent = t('arManualTag');
      } else {
        arLightDot.style.background = safeHex;
        arLightDot.style.boxShadow = `0 0 8px ${safeHex}`;
        arLightText.textContent = `AR: ${lightInfo.kelvin || 5200}K · ${lightInfo.luminancePct || 100}% · ${Math.round(lightInfo.lightAngle || 0)}°`;
        arLightBadge.textContent = safeHex;
      }
      if (colorRefs.keyColor) {
        colorRefs.keyColor.value = safeHex;
      }
      ['lightAngle', 'lightIntensity', 'rimIntensity'].forEach((k) => {
        if (sliderRefs[k] && state[k] !== undefined) {
          sliderRefs[k].input.value = String(state[k]);
          sliderRefs[k].valSpan.textContent = sliderRefs[k].formatFn(state[k]);
        }
      });
    },
    setLightEstActive(isActive) {
      lightEstActive = Boolean(isActive);
      lightEstBtn.textContent = lightEstActive ? t('arLightOn') : t('arLightOff');
      lightEstBtn.classList.toggle('active', lightEstActive);
    },
    setSurfaceTrackedStatus(isLocked, confidence) {
      if (isLocked) {
        arPlaneDot.style.background = '#4ade80';
        arPlaneDot.style.boxShadow = '0 0 6px rgba(74, 222, 128, 0.8)';
        arPlaneBadge.textContent = `${confidence}% ${t('arLockSuffix')}`;
        arPlaneBadge.style.color = '#86efac';
        arPlaneBadge.style.borderColor = '#4ade80';
      } else {
        arPlaneDot.style.background = '#38bdf8';
        arPlaneDot.style.boxShadow = '0 0 6px rgba(56, 189, 248, 0.7)';
        arPlaneBadge.style.color = '#7dd3fc';
        arPlaneBadge.style.borderColor = 'rgba(56, 189, 248, 0.35)';
      }
    },
    setTapPlaceActive(isActive) {
      tapPlaceActive = Boolean(isActive);
      tapPlaceBtn.textContent = tapPlaceActive ? t('arTapOn') : t('arTapOff');
      tapPlaceBtn.classList.toggle('active', tapPlaceActive);
    },
    setMirrorLabel(isMirrored) {
      arMirroredState = Boolean(isMirrored);
      mirrorBtn.textContent = arMirroredState ? t('arMirrorOn') : t('arMirrorOff');
    },
    setEpochLabel(name) {
      customEpochName = name || null;
      epochBtn.textContent = customEpochName ? `${t('epochBtnPrefix')}${customEpochName}` : t('epochDefaultBtn');
    },
    setSleepModeActive(isSleep) {
      isSleepingMode = Boolean(isSleep);
      sleepToggleBtn.textContent = isSleepingMode ? t('sleepOn') : t('sleepOff');
      sleepToggleBtn.classList.toggle('active', isSleepingMode);
    },
    setPlasmaModeActive(isPlasma) {
      plasmaActive = Boolean(isPlasma);
      plasmaBtn.textContent = plasmaActive ? t('plasmaOn') : t('plasmaOff');
      plasmaBtn.classList.toggle('active', plasmaActive);
    },
    setHairstyleActive(styleId) {
      activeHairId = Number(styleId) || 0;
      Object.keys(hairButtons).forEach((id) => {
        hairButtons[id].classList.toggle('active', Number(id) === activeHairId);
      });
    },
    setPerformanceModeActive(active) {
      updatePerfModeUI(Boolean(active));
    },
    setCreaturesCount(count) {
      updateCreaturesToggleUI(count);
    },
    updateVoiceBadge(snap) {
      if (!topVoicePill || !snap) return;
      lastVoiceSnapshot = snap;
      const vLbl = topVoicePill.querySelector('.scene-pill-label');
      if (vLbl) {
        vLbl.textContent = `🎙️ Lvl ${snap.level}: ${snap.levelTitle}`;
      }
    },
    syncPublicGateUI() {
      syncPublicPolicyUI();
    },
    toggleWiderMenu(forcedOpen = null) {
      const next = forcedOpen === null ? !isWiderMenuOpen : Boolean(forcedOpen);
      applyWiderMenuState(next);
      return next;
    },
    isWiderMenuOpen() {
      return isWiderMenuOpen;
    }
  };
}

