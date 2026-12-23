// @ts-nocheck -- TODO: migrate to strict checkJs
// Prezentacja Edycji Publicznej GitHub (Karta Powitalna, Pasek Reakcji 3D, Tryb Kino, Pocztówki PNG)
import { t, getLang, toggleLang, subscribeLang } from '../config/i18n.js';
import {
  synapticPhysicsEngine,
  SYNAPSE_CHANNELS,
  SYNAPTIC_MIN_WEIGHT,
  SYNAPTIC_MAX_WEIGHT
} from '../ai/synapticPhysicsEngine.js';

const WELCOME_DISMISSED_KEY = 'ekotone_demo_welcome_dismissed_v1';

export function initDemoShowcase(handlers = {}) {
  let cinemaMode = false;
  let sleeping = Boolean(handlers.initialSleeping);
  let creaturesCount = Number(handlers.initialCreaturesCount) === 2 ? 2 : 1;
  let playTrayOpen = false;
  let activeEnvironment = String(handlers.initialEnvironment || 'studio');
  let activeHairstyle = Number(handlers.initialHairstyle) || 0;
  let plasmaMode = Boolean(handlers.initialPlasmaMode);
  let toastDismissTimer = null;
  if (document.body) {
    document.body.dataset.cinemaManaged = '1';
  }

  // 1. Pasek Szybkich Reakcji i Póz Stworka
  const poseDock = document.createElement('div');
  poseDock.id = 'demo-pose-dock';
  poseDock.className = 'demo-pose-dock';
  poseDock.setAttribute('role', 'toolbar');
  poseDock.setAttribute('aria-label', '3D Creature Pose & Reaction Dock');

  const btnJoy = document.createElement('button');
  btnJoy.type = 'button';
  btnJoy.className = 'demo-dock-btn whitespace-nowrap';
  btnJoy.addEventListener('click', () => handlers.onJoy?.());

  const btnSalto = document.createElement('button');
  btnSalto.type = 'button';
  btnSalto.className = 'demo-dock-btn whitespace-nowrap';
  btnSalto.addEventListener('click', () => handlers.onSalto?.());

  const btnSleep = document.createElement('button');
  btnSleep.type = 'button';
  btnSleep.className = 'demo-dock-btn whitespace-nowrap';
  const syncSleepBtn = () => {
    btnSleep.textContent = sleeping ? t('dockWake') : t('dockSleep');
    btnSleep.classList.toggle('is-active', sleeping);
    btnSleep.setAttribute('aria-pressed', String(sleeping));
  };
  btnSleep.addEventListener('click', () => {
    sleeping = !sleeping;
    syncSleepBtn();
    handlers.onToggleSleep?.(sleeping);
  });

  const btnWave = document.createElement('button');
  btnWave.type = 'button';
  btnWave.className = 'demo-dock-btn whitespace-nowrap';
  btnWave.addEventListener('click', () => handlers.onWave?.());

  const btnCreatures = document.createElement('button');
  btnCreatures.type = 'button';
  btnCreatures.className = 'demo-dock-btn is-creature whitespace-nowrap';
  const syncCreaturesBtn = () => {
    const two = creaturesCount === 2;
    btnCreatures.textContent = two ? t('dockTwo') : t('dockOne');
    btnCreatures.classList.toggle('is-active', two);
    btnCreatures.setAttribute('aria-pressed', String(two));
  };
  btnCreatures.addEventListener('click', () => {
    handlers.onToggleCreatures?.();
  });

  const btnPostcard = document.createElement('button');
  btnPostcard.type = 'button';
  btnPostcard.className = 'demo-dock-btn is-accent whitespace-nowrap';
  btnPostcard.addEventListener('click', () => handlers.onCapturePostcard?.());

  const btnMore = document.createElement('button');
  btnMore.id = 'demo-btn-more';
  btnMore.type = 'button';
  btnMore.className = 'demo-dock-btn is-more whitespace-nowrap';
  btnMore.setAttribute('aria-expanded', 'false');
  btnMore.setAttribute('aria-controls', 'demo-play-tray');

  const btnLang = document.createElement('button');
  btnLang.id = 'demo-btn-lang';
  btnLang.type = 'button';
  btnLang.className = 'demo-dock-btn is-lang font-mono whitespace-nowrap';
  btnLang.setAttribute('aria-label', 'Switch language PL / EN');
  btnLang.addEventListener('click', () => toggleLang());

  document.getElementById('ekotone-boot-chip')?.remove();
  let btnOwnerPortal = /** @type {HTMLButtonElement | null} */ (document.getElementById('demo-btn-owner-portal'));
  if (!btnOwnerPortal) {
    btnOwnerPortal = document.createElement('button');
    btnOwnerPortal.id = 'demo-btn-owner-portal';
    btnOwnerPortal.type = 'button';
    btnOwnerPortal.className = 'demo-owner-fab is-owner whitespace-nowrap';
    document.body.appendChild(btnOwnerPortal);
  }
  if (!btnOwnerPortal.dataset.ownerQuickBound) {
    btnOwnerPortal.dataset.ownerQuickBound = '1';
    btnOwnerPortal.addEventListener('click', () => handlers.onOpenCommercePortal?.('owner_setup'));
  }

  poseDock.appendChild(btnJoy);
  poseDock.appendChild(btnSalto);
  poseDock.appendChild(btnSleep);
  poseDock.appendChild(btnWave);
  poseDock.appendChild(btnCreatures);
  poseDock.appendChild(btnPostcard);
  if (handlers.enableExtendedPlayTray !== false) {
    poseDock.appendChild(btnMore);
  }
  poseDock.appendChild(btnLang);
  document.body.appendChild(poseDock);

  // 1b. Rozwijany pasek rozszerzonych zabaw Ekotona (Sceny, Triki, Fryzury, Plazma, Reset Kamery)
  const playTray = document.createElement('div');
  playTray.id = 'demo-play-tray';
  playTray.className = 'demo-play-tray';
  playTray.setAttribute('role', 'toolbar');
  playTray.setAttribute('aria-label', 'Extended Ekotone 3D Play Controls');
  playTray.hidden = true;

  const sceneIds = [
    { id: 'studio', labelKey: 'dockSceneStudio', keyNum: '1' },
    { id: 'multiverse', labelKey: 'dockSceneMultiverse', keyNum: '2' },
    { id: 'meadow', labelKey: 'dockSceneMeadow', keyNum: '3' },
    { id: 'highrise', labelKey: 'dockSceneHighrise', keyNum: '4' }
  ];
  const trickDefs = [
    { id: 'frontflip', labelKey: 'dockTrickFlip' },
    { id: 'corkscrew', labelKey: 'dockTrickCork' },
    { id: 'starDance', labelKey: 'dockTrickDance' }
  ];
  const hairDefs = [
    { id: 0, labelKey: 'dockHairNatural' },
    { id: 1, labelKey: 'dockHairCrest' },
    { id: 2, labelKey: 'dockHairPuff' },
    { id: 3, labelKey: 'dockHairSleek' }
  ];

  const sceneLabel = document.createElement('span');
  sceneLabel.className = 'demo-tray-label';
  const sceneGroup = document.createElement('div');
  sceneGroup.className = 'demo-tray-group';
  sceneGroup.appendChild(sceneLabel);
  const sceneButtons = sceneIds.map((sc) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
    b.dataset.scene = sc.id;
    b.title = `${sc.keyNum}`;
    b.addEventListener('click', () => {
      activeEnvironment = sc.id;
      syncTrayStates();
      handlers.onSelectEnvironment?.(sc.id);
    });
    sceneGroup.appendChild(b);
    return { ...sc, el: b };
  });

  const trickLabel = document.createElement('span');
  trickLabel.className = 'demo-tray-label';
  const trickGroup = document.createElement('div');
  trickGroup.className = 'demo-tray-group';
  trickGroup.appendChild(trickLabel);
  const trickButtons = trickDefs.map((tr) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
    b.dataset.trick = tr.id;
    b.addEventListener('click', () => handlers.onTrick?.(tr.id));
    trickGroup.appendChild(b);
    return { ...tr, el: b };
  });

  const furLabel = document.createElement('span');
  furLabel.className = 'demo-tray-label';
  const furGroup = document.createElement('div');
  furGroup.className = 'demo-tray-group';
  furGroup.appendChild(furLabel);
  const hairButtons = hairDefs.map((hr) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
    b.dataset.hairstyle = String(hr.id);
    b.addEventListener('click', () => {
      activeHairstyle = hr.id;
      syncTrayStates();
      handlers.onSelectHairstyle?.(hr.id);
    });
    furGroup.appendChild(b);
    return { ...hr, el: b };
  });

  const btnPlasma = document.createElement('button');
  btnPlasma.id = 'demo-btn-plasma';
  btnPlasma.type = 'button';
  btnPlasma.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
  btnPlasma.addEventListener('click', () => {
    plasmaMode = !plasmaMode;
    syncTrayStates();
    handlers.onTogglePlasma?.(plasmaMode);
  });

  const btnResetCam = document.createElement('button');
  btnResetCam.id = 'demo-btn-reset-cam';
  btnResetCam.type = 'button';
  btnResetCam.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
  btnResetCam.title = 'R';
  btnResetCam.addEventListener('click', () => handlers.onResetCamera?.());

  furGroup.appendChild(btnPlasma);
  furGroup.appendChild(btnResetCam);

  const voiceLabel = document.createElement('span');
  voiceLabel.className = 'demo-tray-label';
  const voiceGroup = document.createElement('div');
  voiceGroup.className = 'demo-tray-group';
  voiceGroup.appendChild(voiceLabel);

  const btnNeuroVoice = document.createElement('button');
  btnNeuroVoice.id = 'demo-btn-neuro-voice';
  btnNeuroVoice.type = 'button';
  btnNeuroVoice.className = 'demo-dock-btn demo-tray-btn is-accent whitespace-nowrap';
  btnNeuroVoice.addEventListener('click', () => handlers.onOpenNeuroVoice?.());

  const btnNeuroHud = document.createElement('button');
  btnNeuroHud.id = 'demo-btn-neuro-hud';
  btnNeuroHud.type = 'button';
  btnNeuroHud.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
  btnNeuroHud.addEventListener('click', () => handlers.onToggleNeuroHud?.());

  const btnSynapsesFloat = document.createElement('button');
  btnSynapsesFloat.id = 'demo-btn-synapses-float';
  btnSynapsesFloat.type = 'button';
  btnSynapsesFloat.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
  btnSynapsesFloat.addEventListener('click', () => {
    const active = Boolean(handlers.onToggleSynapsesFloat?.());
    btnSynapsesFloat.classList.toggle('is-active', active);
    btnSynapsesFloat.setAttribute('aria-pressed', String(active));
  });

  const btnSynapsesLab = document.createElement('button');
  btnSynapsesLab.id = 'demo-btn-synapses-lab';
  btnSynapsesLab.type = 'button';
  btnSynapsesLab.className = 'demo-dock-btn demo-tray-btn whitespace-nowrap';
  btnSynapsesLab.addEventListener('click', () => handlers.onOpenSynapsesLab?.());

  voiceGroup.appendChild(btnNeuroVoice);
  voiceGroup.appendChild(btnNeuroHud);
  voiceGroup.appendChild(btnSynapsesFloat);
  voiceGroup.appendChild(btnSynapsesLab);

  // Compact single-row quick synapse weight sliders inside #demo-play-tray
  const synapseRow = document.createElement('div');
  synapseRow.className = 'demo-tray-group demo-synapse-tray-row';
  const synapseLabel = document.createElement('span');
  synapseLabel.className = 'demo-tray-label';
  synapseRow.appendChild(synapseLabel);

  /** @type {Record<string, { slider: HTMLInputElement, pct: HTMLElement, nameEl: HTMLElement }>} */
  const traySynapseRefs = {};
  for (const ch of SYNAPSE_CHANNELS) {
    const chip = document.createElement('label');
    chip.className = 'demo-synapse-chip';
    chip.style.setProperty('--syn-color', ch.color);

    const nameEl = document.createElement('span');
    nameEl.className = 'demo-synapse-name';
    nameEl.textContent = `${ch.icon} ${getLang() === 'en' ? ch.shortEn : ch.shortPl}`;

    const slider = document.createElement('input');
    slider.id = `demo-tray-synapse-${ch.id}`;
    slider.className = 'demo-synapse-slider';
    slider.type = 'range';
    slider.min = String(SYNAPTIC_MIN_WEIGHT);
    slider.max = String(SYNAPTIC_MAX_WEIGHT);
    slider.step = '0.05';
    slider.setAttribute('aria-label', `${ch.labelPl} synapse weight`);
    slider.style.accentColor = ch.color;
    slider.addEventListener('input', () => {
      synapticPhysicsEngine.setWeight(ch.id, Number(slider.value), true);
    });

    const pct = document.createElement('span');
    pct.id = `demo-tray-synapse-pct-${ch.id}`;
    pct.className = 'demo-synapse-pct font-mono tabular-nums';
    pct.textContent = '100%';

    chip.append(nameEl, slider, pct);
    synapseRow.appendChild(chip);
    traySynapseRefs[ch.id] = { slider, pct, nameEl };
  }

  const unsubSynapses = synapticPhysicsEngine.subscribe((snap) => {
    for (const ch of SYNAPSE_CHANNELS) {
      const ref = traySynapseRefs[ch.id];
      if (!ref) continue;
      const w = snap.weights[ch.id] ?? 1.0;
      if (document.activeElement !== ref.slider) {
        ref.slider.value = String(w);
      }
      ref.pct.textContent = `${Math.round(w * 100)}%`;
    }
  });

  playTray.appendChild(sceneGroup);
  playTray.appendChild(trickGroup);
  playTray.appendChild(furGroup);
  playTray.appendChild(voiceGroup);
  playTray.appendChild(synapseRow);
  document.body.appendChild(playTray);

  const syncMoreBtn = () => {
    const lang = getLang();
    btnMore.textContent = playTrayOpen ? t('dockLess', lang) : t('dockMore', lang);
    btnMore.classList.toggle('is-active', playTrayOpen);
    btnMore.setAttribute('aria-expanded', String(playTrayOpen));
    playTray.hidden = !playTrayOpen;
    btnOwnerPortal.hidden = playTrayOpen;
  };

  const syncTrayStates = () => {
    const lang = getLang();
    sceneButtons.forEach(({ id, el }) => {
      const isActive = activeEnvironment === id;
      el.classList.toggle('is-active', isActive);
      el.setAttribute('aria-pressed', String(isActive));
    });
    hairButtons.forEach(({ id, el }) => {
      const isActive = activeHairstyle === id;
      el.classList.toggle('is-active', isActive);
      el.setAttribute('aria-pressed', String(isActive));
    });
    btnPlasma.textContent = plasmaMode ? t('dockPlasmaOn', lang) : t('dockPlasmaOff', lang);
    btnPlasma.classList.toggle('is-active', plasmaMode);
    btnPlasma.setAttribute('aria-pressed', String(plasmaMode));
  };

  btnMore.addEventListener('click', () => {
    playTrayOpen = !playTrayOpen;
    syncMoreBtn();
  });

  // 2. Pigułka Wyjścia z Trybu Kino
  const cinemaExitPill = document.createElement('button');
  cinemaExitPill.id = 'cinema-exit-pill';
  cinemaExitPill.type = 'button';
  cinemaExitPill.className = 'cinema-exit-pill whitespace-nowrap';
  cinemaExitPill.addEventListener('click', () => setCinemaMode(false));
  document.body.appendChild(cinemaExitPill);

  // 3. Toast / Podgląd Pocztówki PNG
  const postcardToast = document.createElement('div');
  postcardToast.id = 'postcard-toast';
  postcardToast.className = 'postcard-toast';
  postcardToast.setAttribute('aria-live', 'polite');
  postcardToast.hidden = true;
  postcardToast.innerHTML = `
    <img class="postcard-toast-thumb" alt="Ekotone 3D Postcard Preview" />
    <div class="postcard-toast-meta">
      <strong class="postcard-toast-title"></strong>
      <span class="postcard-toast-filename font-mono"></span>
      <div class="postcard-toast-actions">
        <a class="postcard-download-link whitespace-nowrap" download="Ekotone-3D-Postcard.png"></a>
        <button type="button" class="postcard-close-btn whitespace-nowrap"></button>
      </div>
    </div>
  `;
  const toastCloseBtn = postcardToast.querySelector('.postcard-close-btn');
  toastCloseBtn?.addEventListener('click', () => {
    postcardToast.hidden = true;
    if (toastDismissTimer) clearTimeout(toastDismissTimer);
  });
  postcardToast.addEventListener('mouseenter', () => {
    if (toastDismissTimer) clearTimeout(toastDismissTimer);
  });
  document.body.appendChild(postcardToast);

  // 4. Karta Powitalna Demo (First-Visit Welcome Card)
  let welcomeCard = null;

  function renderWelcomeCardContent() {
    if (!welcomeCard) return;
    const lang = getLang();
    welcomeCard.setAttribute('aria-label', t('welcomeTitle', lang));
    welcomeCard.innerHTML = `
      <div class="demo-welcome-shell">
        <div class="demo-welcome-kicker font-mono">${t('welcomeKicker', lang)}</div>
        <h2 class="demo-welcome-title">${t('welcomeTitle', lang)}</h2>
        <p class="demo-welcome-subtitle">${t('welcomeSubtitle', lang)}</p>
        <div class="demo-welcome-features">
          <div class="demo-welcome-feature">
            <strong>${t('welcomeF1Title', lang)}</strong>
            <span>${t('welcomeF1Desc', lang)}</span>
          </div>
          <div class="demo-welcome-feature">
            <strong>${t('welcomeF2Title', lang)}</strong>
            <span>${t('welcomeF2Desc', lang)}</span>
          </div>
          <div class="demo-welcome-feature">
            <strong>${t('welcomeF3Title', lang)}</strong>
            <span>${t('welcomeF3Desc', lang)}</span>
          </div>
          <div class="demo-welcome-feature">
            <strong>${t('welcomeF4Title', lang)}</strong>
            <span>${t('welcomeF4Desc', lang)}</span>
          </div>
        </div>
        <div class="demo-welcome-actions">
          <button type="button" id="dw-btn-start" class="demo-welcome-primary whitespace-nowrap">
            ${t('welcomeStart', lang)}
          </button>
          <button type="button" id="dw-btn-two" class="demo-welcome-sec whitespace-nowrap">
            ${t('welcomeShowTwo', lang)}
          </button>
          <button type="button" id="dw-btn-ar" class="demo-welcome-sec whitespace-nowrap">
            ${t('welcomeAR', lang)}
          </button>
          <button type="button" id="dw-btn-dismiss" class="demo-welcome-ghost whitespace-nowrap">
            ${t('welcomeDismiss', lang)}
          </button>
        </div>
      </div>
    `;

    welcomeCard.querySelector('#dw-btn-start')?.addEventListener('click', () => closeWelcomeCard(false));
    welcomeCard.querySelector('#dw-btn-two')?.addEventListener('click', () => {
      handlers.onSetCreaturesCount?.(2);
      closeWelcomeCard(false);
    });
    welcomeCard.querySelector('#dw-btn-ar')?.addEventListener('click', () => {
      handlers.onSelectAR?.();
      closeWelcomeCard(false);
    });
    welcomeCard.querySelector('#dw-btn-dismiss')?.addEventListener('click', () => closeWelcomeCard(true));
  }

  function closeWelcomeCard(rememberDismiss = false) {
    if (rememberDismiss && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem(WELCOME_DISMISSED_KEY, '1');
      } catch {}
    }
    if (welcomeCard) {
      welcomeCard.remove();
      welcomeCard = null;
    }
  }

  function openWelcomeCard() {
    if (welcomeCard) return;
    welcomeCard = document.createElement('div');
    welcomeCard.id = 'demo-welcome-card';
    welcomeCard.className = 'demo-welcome-backdrop';
    welcomeCard.setAttribute('role', 'dialog');
    welcomeCard.setAttribute('aria-modal', 'true');
    welcomeCard.addEventListener('click', (e) => {
      if (e.target === welcomeCard) closeWelcomeCard(false);
    });
    renderWelcomeCardContent();
    document.body.appendChild(welcomeCard);
  }

  function applyShowcaseLanguage() {
    const lang = getLang();
    btnJoy.textContent = t('dockJoy', lang);
    btnSalto.textContent = t('dockSalto', lang);
    syncSleepBtn();
    btnWave.textContent = t('dockWave', lang);
    syncCreaturesBtn();
    btnPostcard.textContent = t('dockPostcard', lang);
    btnPostcard.title = lang === 'en' ? 'Capture PNG postcard from 3D scene' : 'Zrób pamiątkową pocztówkę PNG ze sceny 3D';
    btnLang.textContent = lang === 'en' ? 'EN / PL' : 'PL / EN';
    btnLang.title = lang === 'en' ? 'Switch interface to Polish' : 'Przełącz interfejs na język angielski';
    syncMoreBtn();

    sceneLabel.textContent = t('dockTrayScenes', lang);
    sceneButtons.forEach(({ labelKey, el }) => {
      el.textContent = t(labelKey, lang);
    });
    trickLabel.textContent = t('dockTrayTricks', lang);
    trickButtons.forEach(({ labelKey, el }) => {
      el.textContent = t(labelKey, lang);
    });
    furLabel.textContent = t('dockTrayFur', lang);
    hairButtons.forEach(({ labelKey, el }) => {
      el.textContent = t(labelKey, lang);
    });
    btnResetCam.textContent = t('dockResetCam', lang);
    voiceLabel.textContent = lang === 'en' ? 'Voice:' : 'Głos:';
    btnNeuroVoice.textContent = t('dockNeuroVoice', lang);
    btnNeuroHud.textContent = t('dockNeuroHud', lang);
    btnSynapsesFloat.textContent = t('dockSynapsesFloat', lang);
    btnSynapsesLab.textContent = t('dockSynapsesLab', lang);
    synapseLabel.textContent = t('dockTraySynapses', lang);
    for (const ch of SYNAPSE_CHANNELS) {
      const ref = traySynapseRefs[ch.id];
      if (ref) ref.nameEl.textContent = `${ch.icon} ${lang === 'en' ? ch.shortEn : ch.shortPl}`;
    }
    btnOwnerPortal.textContent = t('dockOwnerPortal', lang);
    btnOwnerPortal.title = lang === 'en'
      ? 'Open Licenses & EKOTONE OWNER SETUP'
      : 'Otwórz okno Licencje i EKOTONE OWNER SETUP';
    btnOwnerPortal.setAttribute('aria-label', btnOwnerPortal.title);
    syncTrayStates();

    cinemaExitPill.textContent = t('cinemaExit', lang);

    const toastTitle = postcardToast.querySelector('.postcard-toast-title');
    const toastDl = postcardToast.querySelector('.postcard-download-link');
    const toastClose = postcardToast.querySelector('.postcard-close-btn');
    if (toastTitle) toastTitle.textContent = t('postcardReady', lang);
    if (toastDl) toastDl.textContent = t('postcardDownload', lang);
    if (toastClose) toastClose.textContent = t('postcardClose', lang);

    if (welcomeCard) {
      renderWelcomeCardContent();
    }
  }

  applyShowcaseLanguage();
  const unsubLang = subscribeLang(() => applyShowcaseLanguage());

  function setCinemaMode(active) {
    cinemaMode = Boolean(active);
    document.body.classList.toggle('cinema-mode-active', cinemaMode);
    handlers.onCinemaModeChange?.(cinemaMode);
    return cinemaMode;
  }

  function toggleCinemaMode() {
    return setCinemaMode(!cinemaMode);
  }

  function onKeyDown(e) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable) {
      return;
    }
    if (e.key === 'Escape') {
      if (cinemaMode) {
        e.preventDefault();
        setCinemaMode(false);
      } else if (welcomeCard) {
        e.preventDefault();
        closeWelcomeCard(false);
      }
      return;
    }
    if ((e.key === 'h' || e.key === 'H') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const hasOpenDialog = Boolean(document.querySelector('.rg-modal-backdrop, .demo-welcome-backdrop, .ekotone-commerce-portal-overlay'));
      if (!hasOpenDialog) {
        e.preventDefault();
        toggleCinemaMode();
      }
    }
  }
  window.addEventListener('keydown', onKeyDown);

  let alreadyDismissed = false;
  if (typeof localStorage !== 'undefined') {
    try {
      alreadyDismissed = localStorage.getItem(WELCOME_DISMISSED_KEY) === '1';
    } catch {}
  }
  if (!alreadyDismissed && handlers.autoOpenWelcome !== false) {
    setTimeout(() => {
      if (!document.querySelector('.rg-modal-backdrop')) {
        openWelcomeCard();
      }
    }, 380);
  }

  return {
    setCinemaMode,
    toggleCinemaMode,
    isCinemaMode: () => cinemaMode,
    setSleepState(isSleep) {
      const next = Boolean(isSleep);
      if (sleeping !== next) {
        sleeping = next;
        syncSleepBtn();
      }
    },
    setCreaturesCount(count) {
      const next = Number(count) === 2 ? 2 : 1;
      if (creaturesCount !== next) {
        creaturesCount = next;
        syncCreaturesBtn();
      }
    },
    setActiveEnvironment(envId) {
      if (envId && activeEnvironment !== envId) {
        activeEnvironment = envId;
        syncTrayStates();
      }
    },
    setActiveHairstyle(styleId) {
      const next = Number(styleId) || 0;
      if (activeHairstyle !== next) {
        activeHairstyle = next;
        syncTrayStates();
      }
    },
    setPlasmaMode(active) {
      const next = Boolean(active);
      if (plasmaMode !== next) {
        plasmaMode = next;
        syncTrayStates();
      }
    },
    openWelcomeCard,
    closeWelcomeCard,
    showPostcardToast(dataUrl, filename = `${t('postcardFilePrefix')}.png`) {
      const thumb = postcardToast.querySelector('.postcard-toast-thumb');
      const nameEl = postcardToast.querySelector('.postcard-toast-filename');
      const dlLink = postcardToast.querySelector('.postcard-download-link');
      if (thumb) thumb.src = dataUrl;
      if (nameEl) nameEl.textContent = filename;
      if (dlLink) {
        dlLink.href = dataUrl;
        dlLink.download = filename;
      }
      postcardToast.hidden = false;
      if (toastDismissTimer) clearTimeout(toastDismissTimer);
      toastDismissTimer = setTimeout(() => {
        postcardToast.hidden = true;
      }, 9000);
    },
    dispose() {
      if (document.body) {
        delete document.body.dataset.cinemaManaged;
      }
      unsubLang?.();
      unsubSynapses?.();
      window.removeEventListener('keydown', onKeyDown);
      if (toastDismissTimer) clearTimeout(toastDismissTimer);
      poseDock.remove();
      btnOwnerPortal.remove();
      playTray.remove();
      cinemaExitPill.remove();
      postcardToast.remove();
      welcomeCard?.remove();
    }
  };
}
