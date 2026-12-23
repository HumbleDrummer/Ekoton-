// Hybrydowy Silnik Dwujęzyczny PL / EN (Polski domyślny + English — dwa pionierskie języki Ekotone 3D)
export const LANG_STORAGE_KEY = 'ekotone_ui_lang_v1';
export const SUPPORTED_LANGS = Object.freeze(['pl', 'en']);

const ENV_NAMES = {
  pl: {
    studio: 'Studio',
    multiverse: 'Multiwersum',
    meadow: 'Chmury',
    highrise: 'Biurko',
    ar: 'Kamera AR'
  },
  en: {
    studio: 'Studio',
    multiverse: 'Multiverse',
    meadow: 'Cloud Sky',
    highrise: 'Cozy Desk',
    ar: 'AR Camera'
  }
};

const DICTIONARY = {
  pl: {
    pageNavFur: 'Ekotone 3D · Futro',
    pageNavGrass: 'Malowanie Trawy GPU',
    widerMenuOpen: '☰ Szersze menu ▴',
    widerMenuClosed: '☰ Szersze menu ▾',
    navSalto: '🤸‍♂️ Salto!',
    navSpeech: '🎙️ Mowa Ekotone',
    navQuantum: '⚛️ Komputer Kwantowy',
    navPerf: '⚡ 60 FPS',
    navPerfOn: '⚡ 60 FPS (WŁ)',
    navCreatureOne: '1 Stworek',
    navCreatureTwo: '2 Stworki',
    navPostcard: '📸 Pocztówka',
    navCinema: '🎬 Kino',
    navDemo: '👋 Demo',
    navShortcuts: '⌨️ Skróty',
    navGateLocked: '🔒 Edycja Publiczna',
    navGateOwner: '🔓 Strefa Właściciela',
    navGateMobileLocked: '🔒 GitHub',
    navGateMobileOwner: '🔓 Właściciel',
    navGpuOn: 'Futro WebGPU: WŁ',
    navGpuOff: 'Tryb WebGL: WŁ',
    navShop: '🛍️ Sklep',
    navTerminal: '💻 Terminal & Czat',
    navOptions: '⚙️ Opcje',
    navGuide: '📖 Instrukcja',
    mobileSettings: 'Ustawienia',
    mobileSalto: '🤸‍♂️ Salto',
    mobileVoice: '🎙️ Mowa',
    mobileQuantum: '⚛️ Kwantowy',
    mobilePostcard: '📸 PNG',
    mobileCinema: '🎬 Kino',
    mobileDone: 'Gotowe',
    mobileOptions: 'Opcje',
    shortcutsTitle: 'Skróty Klawiszowe Ekotone 3D',
    shortcutsSubtitle: 'Szybkie sterowanie symulacją, menu i głosem bez odrywania rąk od klawiatury.',
    shortcutsClose: 'Zamknij (ESC)',
    panelTitle: 'Materiały i Światło',
    panelCollapse: 'Zwiń',
    panelExpand: 'Rozwiń',
    secSceneMobile: 'Wybór Sceny',
    secPresets: 'Szybkie Style Futra',
    secSmile: 'Mimika i Uśmiech',
    secAcrobatics: 'Akrobatyka i Salta',
    secCoat: 'Materiały Futerka',
    secMultiverse: 'Multiwersum i Organizm',
    secShading: 'Cieniowanie Włosa',
    secLighting: 'Światło i Wiatr',
    secPerformance: 'Wydajność i Płynność (60 FPS)',
    secAR: 'Sterowanie Kamerą AR',
    smileWidth: 'Szerokość uśmiechu',
    smileWideDesc: 'Szeroki i ciepły',
    smileSoftDesc: 'Delikatny',
    smileJoy: 'Empatia i radość',
    smileLiveliness: 'Mikrodynamika życia',
    smileBreathUnit: 'Oddech',
    btnGiggle: '✨ Radość i chichot (Boop)',
    saltoTip: '💡 Podpowiedź: Stuknij dwukrotnie w stworzenie (double-tap), aby natychmiast wykonać salto!',
    btnWebGPU: 'WebGPU (Domyślny)',
    btnWebGL: 'WebGL (Lekki)',
    furLength: 'Długość futra',
    furDensity: 'Gęstość włosa',
    curliness: 'Kręcenie i fale',
    clumping: 'Zgrupowanie kępek',
    hairstyleLabel: 'Stylizacja i układ futerka',
    plasmaOff: '✨ Połysk Plazmowy: WYŁ',
    plasmaOn: '✨ Połysk Plazmowy: WŁ',
    sleepOff: '🌙 Tryb Snu: CZUWA',
    sleepOn: '🌙 Tryb Snu: ŚPI',
    epochBtnPrefix: '🌌 Epoka: ',
    epochDefaultBtn: '🌌 Następna Epoka: Pustka Aethelgardu',
    companionOn: '⭐ Gwiezdny Pływak: WIDOCZNY',
    companionOff: '⭐ Gwiezdny Pływak: UKRYTY',
    baseColor: 'Kolor nasady',
    tipColor: 'Kolor końcówek',
    roughness: 'Matowość włosa',
    specular: 'Połysk lustrzany',
    keyColor: 'Kolor głównego światła',
    lightAngle: 'Kąt lampy głównej',
    lightIntensity: 'Moc światła',
    rimIntensity: 'Poświata krawędzi',
    windStrength: 'Siła wiatru',
    perfModeOff: '⚡ Tryb Ultra-Wydajności (Mobile 60 FPS): WYŁ',
    perfModeOn: '⚡ Mobile 60 FPS: AKTYWNY (Płynny jak światło)',
    perfNote: '🚀 Optymalizacja pod telefony: redukuje overdraw GPU, ustawia optymalny DPR 1.0x i utrzymuje płynne 60 FPS.',
    recordOff: '⏺ Tryb Nagrania (60 FPS): WYŁ',
    recordOn: '⏺ Tryb Nagrania: 60 FPS WŁ',
    dprFast: '1x (Szybki)',
    dprRetina: '2x (Retina)',
    autoGuardOn: '🛡 Auto-Ochrona 60 FPS: WŁ',
    autoGuardOff: '🛡 Auto-Ochrona 60 FPS: WYŁ',
    arReady: 'Gotowy na kamerę AR',
    arDetecting: 'Wykrywanie płaszczyzny z wideo...',
    arLightSample: 'Światło AR: 5200K · 100% · -32°',
    arLightManual: 'Światło AR: WYŁ (Ręczne Studio)',
    arManualTag: 'RĘCZNE',
    arTapOn: 'Dotknij by ustawić: WŁ',
    arTapOff: 'Dotknij by ustawić: WYŁ',
    arLightOn: 'Światło AR: WŁ',
    arLightOff: 'Światło AR: WYŁ',
    arReset: 'Resetuj',
    arMirrorOn: 'Lustro: WŁ',
    arMirrorOff: 'Lustro: WYŁ',
    arFlipCam: 'Zmień / Odśwież kamerę',
    arLockSuffix: 'blokada',
    arConfSuffix: 'pewności',
    dockJoy: '✨ Radość',
    dockSalto: '🤸 Salto',
    dockSleep: '🌙 Drzemka',
    dockWake: '☀️ Obudź',
    dockWave: '🌊 Fala',
    dockOne: '🐾 1 Stworek',
    dockTwo: '🐾 2 Stworki',
    dockPostcard: '📸 Pocztówka',
    dockMore: '🎛️ Więcej ▾',
    dockLess: '🎛️ Mniej ▴',
    dockResetCam: '↺ Kamera',
    dockOwnerPortal: '🔑 Licencje · Owner Setup',
    dockNeuroVoice: '🧠 Fundament Neurogłosu',
    dockNeuroHud: '📌 Mini-HUD',
    dockSynapsesFloat: '⚡ Synapsy 3D',
    dockSynapsesLab: '⚡ Lab Synaps',
    dockTraySynapses: 'Synapsy:',
    navOwnerPortal: '🏛️ Licencje i Owner Setup',
    dockPlasmaOn: '⚡ Plazma: WŁ',
    dockPlasmaOff: '⚡ Plazma: WYŁ',
    dockTrickFlip: '🤸 Salto',
    dockTrickCork: '🌀 Śruba',
    dockTrickDance: '⭐ Taniec',
    dockSceneStudio: 'Studio',
    dockSceneMultiverse: 'Multiwersum',
    dockSceneMeadow: 'Chmury',
    dockSceneHighrise: 'Biurko',
    dockHairNatural: 'Klasyk',
    dockHairCrest: 'Irokez',
    dockHairPuff: 'Puszek',
    dockHairSleek: 'Gładkie',
    dockTrayScenes: 'Scena:',
    dockTrayTricks: 'Triki:',
    dockTrayFur: 'Futro:',
    cinemaExit: 'Wyjdź z Trybu Kino (ESC)',
    postcardReady: 'Pocztówka 3D gotowa',
    postcardDownload: 'Pobierz PNG',
    postcardClose: 'Zamknij',
    postcardFilePrefix: 'Ekotone-3D-Pocztowka',
    welcomeKicker: 'PUBLICZNE DEMO GITHUB · PL / EN',
    welcomeTitle: 'Witaj w Ekotone 3D — Interaktywnym Symulatorze Futra',
    welcomeSubtitle: 'Przeciągnij kursorem po puszystym Ekotone, obracaj kamerę w 3D, przełączaj język PL / EN, dodaj drugiego stworka jednym kliknięciem albo zapisz pocztówkę PNG.',
    welcomeF1Title: 'Głaskanie & Fizyka Futra',
    welcomeF1Desc: '64 powłoki wolumetryczne WebGL2 / GPGPU reagujące na ruch, wiatr i światło.',
    welcomeF2Title: '1 Stworek lub 2 Stworki',
    welcomeF2Desc: 'Dodaj lub ukryj małego towarzysza Puffika jednym kliknięciem.',
    welcomeF3Title: 'Tryb Kino & Pocztówki PNG',
    welcomeF3Desc: 'Wycisz interfejs klawiszem H lub zapisz pamiątkową pocztówkę 3D.',
    welcomeF4Title: 'Języki Pionierskie PL / EN',
    welcomeF4Desc: 'Przełączaj polski i angielski w głównym menu pod przyszłe modele.',
    welcomeStart: 'Zacznij zabawę 3D',
    welcomeShowTwo: '🐾 Pokaż 2 Stworki',
    welcomeAR: '📷 Kamera AR',
    welcomeDismiss: 'Nie pokazuj ponownie',
    hudDefaultLocked: 'Przeciągnij po Ekotone, aby pogłaskać futro · Kliknij stworka po radość · Przełączaj PL/EN i „1/2 Stworki” u góry',
    hudDefaultUnlocked: 'Strefa Właściciela aktywna · Przeciągnij po Ekotone lub chwyć Puffika w 3D · Klawisz H = Tryb Kino',
    hudArActive: 'Kamera AR aktywna: dotknij ekranu, aby postawić Ekotone · Głaszcz lub klikaj stworki',
    hudJoy: 'Ekotone cieszy się i podskakuje z radości!',
    hudSalto: 'Akrobatyczne salto 360°!',
    hudWave: 'Fala energii i podmuch wiatru przeszły po futerku!',
    hudSleepOn: 'Ekotone zasnął spokojnie · Kliknij stworka lub „Obudź”, aby kontynuować',
    hudSleepOff: 'Ekotone obudził się pełen energii!',
    hudTwoCreatures: 'Na scenie są 2 stworki: Ekotone i Mały Puffik!',
    hudOneCreature: 'Na scenie pozostał 1 stworek (Ekotone).',
    hudPostcardSaved: 'Zapisano pocztówkę 3D: ',
    hudPostcardFail: 'Nie udało się wygenerować pocztówki PNG z tej sceny.',
    rgKicker: 'PUBLIC GITHUB RELEASE GATE · PL / EN HYBRID',
    rgTitle: 'Brama Publikacji · Edycja Publiczna vs Strefa Właściciela',
    rgClose: 'Zamknij',
    rgTabPublic: '🌍 Publikacja Publiczna (GitHub)',
    rgTabOwner: '🔐 Strefa Właściciela (Prywatna)',
    rgTabOwnerOpen: '🔓 Strefa Właściciela (Odblokowana)',
    rgBadgePublic: 'PUBLICZNE DEMO',
    rgBadgeOwner: 'PODGLĄD TWÓRCY · ODBLOKOWANO',
    rgHeroReadyTitle: 'Wersja Publiczna GitHub gotowa — 100% czysta i bezpieczna',
    rgHeroReadyDesc: 'Odwiedzający z GitHuba widzą wyłącznie symulator 3D, przełącznik języka PL/EN, „1/2 Stworki”, pasek reakcji, Tryb Kino i Pocztówki PNG. Prywatne klucze i moduły są odcięte.',
    rgHeroPreviewTitle: 'Wykryto aktywne moduły podglądu twórcy',
    rgHeroPreviewDesc: 'Przed publikacją kliknij „Blokuj Wszystko i Podpisz Wydanie”, aby przywrócić pełną blokadę publiczną.',
    rgLockAllBtnReady: '🔒 Blokuj Wszystko i Podpisz Wydanie',
    rgLockAllBtnFix: '🔒 Blokuj Wszystko i Podpisz (Napraw Teraz)',
    rgToggleCreatures: 'Przełącz: 1 / 2 Stworki',
    rgCreaturesTwo: 'Aktualny stan na scenie: 2 Stworki (Ekotone + Mały Puffik)',
    rgCreaturesOne: 'Aktualny stan na scenie: 1 Stworek (tylko główny Ekotone)',
    rgColPublished: 'Publikowane Publicznie (Dla Gości GitHub)',
    rgColBlocked: 'Zablokowane / Odcięte Przed GitHubem',
    rgCountFeatures: 'funkcji',
    rgCountModules: 'modułów',
    rgTagPublic: 'PUBLICZNE',
    rgTagLocked: '🔒 ZABLOKOWANE',
    rgTagPreview: '🔓 PODGLĄD',
    rgAuditTitle: 'Audyt Czystości i Pieczęć Kryptograficzna GitHub',
    rgExportChecklist: 'Pobierz Raport JSON',
    rgCopySummary: 'Kopiuj Checklistę GitHub',
    rgCheatTitle: 'Jak działają PUBLIC_RELEASE_MODE i ADMIN_UNLOCK_SECRET (Ściąga GitHub PL/EN)',
    rgCheatPublicTitle: 'PUBLIC_RELEASE_MODE (Tryb Publicznego Odczytu / Public Read Mode)',
    rgCheatPublicDesc: 'Serwerowy wyłącznik bezpieczeństwa. Gdy ma wartość true, aplikacja startuje jako czyste publiczne demo 3D i blokuje prywatne API (HTTP 403) dla zwykłych użytkowników.',
    rgCheatSecretTitle: 'ADMIN_UNLOCK_SECRET (Tajny Klucz Odblokowania Właściciela)',
    rgCheatSecretDesc: 'Twoje prywatne hasło trzymane WYŁĄCZNIE w lokalnym pliku .env (ignorowanym przez Git). Pozwala odblokować Strefę Właściciela tokenem Bearer HMAC-SHA256 tylko w pamięci RAM.',
    rgCopyGithubMd: '📋 Kopiuj zwięzły blok na GitHub (.md)',
    rgCopyEnvTemplate: '📋 Kopiuj szablon .env',
    rgCertEmptyTitle: 'Brak podpisanego manifestu wydania',
    rgCertEmptyTag: 'NIEPODPISANO',
    rgCertEmptyDesc: 'Kliknij „🔒 Blokuj Wszystko i Podpisz Wydanie”, aby opieczętować konfigurację publiczną algorytmem SHA-256 + ECDSA (oraz HMAC-SHA256 serwera dla właściciela).',
    rgCertSignedTitle: 'Certyfikat Wydania Publicznego',
    rgCertSignedTag: 'PODPISANO KRYPTOGRAFICZNIE',
    rgOwnerAuthTitleFirst: 'Pierwsza Konfiguracja Tajnego Klucza Właściciela',
    rgOwnerAuthTitleLogin: 'Logowanie do Strefy Właściciela',
    rgOwnerSecretLabelFirst: 'Nowe tajne hasło właściciela (min. 6 znaków):',
    rgOwnerSecretLabelLogin: 'Tajny klucz dostępu właściciela (ADMIN_UNLOCK_SECRET):',
    rgOwnerSecretConfirm: 'Powtórz tajne hasło:',
    rgOwnerSubmitFirst: '🔐 Ustanów Klucz i Odblokuj Strefę',
    rgOwnerSubmitLogin: '🔓 Odblokuj Strefę Właściciela',
    rgOwnerSignBtn: '✍️ Podpisz Wydanie Kluczem Serwera (HMAC + ECDSA)',
    rgOwnerBackupBtn: '💾 Pobierz Prywatny Backup Właściciela (JSON)',
    rgOwnerLogoutBtn: '🔒 Wyloguj i Zablokuj pod GitHub'
  },
  en: {
    pageNavFur: 'Ekotone 3D · Fur',
    pageNavGrass: 'GPU Grass Painter',
    widerMenuOpen: '☰ Wide Menu ▴',
    widerMenuClosed: '☰ Wide Menu ▾',
    navSalto: '🤸‍♂️ Flip!',
    navSpeech: '🎙️ Ekotone Speech',
    navQuantum: '⚛️ Quantum QPU',
    navPerf: '⚡ 60 FPS',
    navPerfOn: '⚡ 60 FPS (ON)',
    navCreatureOne: '1 Creature',
    navCreatureTwo: '2 Creatures',
    navPostcard: '📸 Postcard',
    navCinema: '🎬 Cinema',
    navDemo: '👋 Demo',
    navShortcuts: '⌨️ Keys',
    navGateLocked: '🔒 Public Edition',
    navGateOwner: '🔓 Owner Zone',
    navGateMobileLocked: '🔒 GitHub',
    navGateMobileOwner: '🔓 Owner',
    navGpuOn: 'WebGPU Fur: ON',
    navGpuOff: 'WebGL Mode: ON',
    navShop: '🛍️ Shop',
    navTerminal: '💻 Terminal & Chat',
    navOptions: '⚙️ Options',
    navGuide: '📖 Guide',
    mobileSettings: 'Settings',
    mobileSalto: '🤸‍♂️ Flip',
    mobileVoice: '🎙️ Voice',
    mobileQuantum: '⚛️ Quantum',
    mobilePostcard: '📸 PNG',
    mobileCinema: '🎬 Cinema',
    mobileDone: 'Done',
    mobileOptions: 'Options',
    shortcutsTitle: 'Ekotone 3D Keyboard Shortcuts',
    shortcutsSubtitle: 'Fast control over the wide menu, scenes, acrobatics, and voice engine.',
    shortcutsClose: 'Close (ESC)',
    panelTitle: 'Materials & Lighting',
    panelCollapse: 'Collapse',
    panelExpand: 'Expand',
    secSceneMobile: 'Scene Selection',
    secPresets: 'Quick Fur Presets',
    secSmile: 'Expression & Smile',
    secAcrobatics: 'Acrobatics & Flips',
    secCoat: 'Fur Material Physics',
    secMultiverse: 'Multiverse & Organism',
    secShading: 'Physical Hair Shading',
    secLighting: 'Studio Light & Wind',
    secPerformance: 'Performance (60 FPS)',
    secAR: 'AR Camera Controls',
    smileWidth: 'Smile width',
    smileWideDesc: 'Wide & warm',
    smileSoftDesc: 'Gentle',
    smileJoy: 'Empathy & joy',
    smileLiveliness: 'Micro-liveliness',
    smileBreathUnit: 'Breath',
    btnGiggle: '✨ Joy & Giggle (Boop)',
    saltoTip: '💡 Tip: Double-tap the creature to trigger an instant 360° flip!',
    btnWebGPU: 'WebGPU (Default)',
    btnWebGL: 'WebGL (Light)',
    furLength: 'Fur length',
    furDensity: 'Strand density',
    curliness: 'Curliness & waves',
    clumping: 'Fur clumping',
    hairstyleLabel: 'Grooming & Hairstyle',
    plasmaOff: '✨ Plasma Sheen: OFF',
    plasmaOn: '✨ Plasma Sheen: ON',
    sleepOff: '🌙 Sleep Mode: AWAKE',
    sleepOn: '🌙 Sleep Mode: SLEEPING',
    epochBtnPrefix: '🌌 Epoch: ',
    epochDefaultBtn: '🌌 Next Epoch: Void of Aethelgard',
    companionOn: '⭐ Star Swimmer: VISIBLE',
    companionOff: '⭐ Star Swimmer: HIDDEN',
    baseColor: 'Root color',
    tipColor: 'Tip color',
    roughness: 'Hair roughness',
    specular: 'Specular sheen',
    keyColor: 'Key light color',
    lightAngle: 'Key light angle',
    lightIntensity: 'Light intensity',
    rimIntensity: 'Rim glow',
    windStrength: 'Wind strength',
    perfModeOff: '⚡ Mobile 60 FPS Boost: OFF',
    perfModeOn: '⚡ Mobile 60 FPS: ACTIVE (Silk Smooth)',
    perfNote: '🚀 Mobile GPU boost: lowers overdraw, locks DPR 1.0x, and maintains silky 60 FPS.',
    recordOff: '⏺ Record Mode (60 FPS): OFF',
    recordOn: '⏺ Record Mode: 60 FPS ON',
    dprFast: '1x (Fast)',
    dprRetina: '2x (Retina)',
    autoGuardOn: '🛡 Auto-FPS Guard: ON',
    autoGuardOff: '🛡 Auto-FPS Guard: OFF',
    arReady: 'AR Camera ready',
    arDetecting: 'Scanning surface plane...',
    arLightSample: 'AR Light: 5200K · 100% · -32°',
    arLightManual: 'AR Light: OFF (Manual Studio)',
    arManualTag: 'MANUAL',
    arTapOn: 'Tap to place: ON',
    arTapOff: 'Tap to place: OFF',
    arLightOn: 'AR Light: ON',
    arLightOff: 'AR Light: OFF',
    arReset: 'Reset',
    arMirrorOn: 'Mirror: ON',
    arMirrorOff: 'Mirror: OFF',
    arFlipCam: 'Switch / Refresh Camera',
    arLockSuffix: 'lock',
    arConfSuffix: 'confidence',
    dockJoy: '✨ Joy',
    dockSalto: '🤸 Flip',
    dockSleep: '🌙 Nap',
    dockWake: '☀️ Wake',
    dockWave: '🌊 Wave',
    dockOne: '🐾 1 Creature',
    dockTwo: '🐾 2 Creatures',
    dockPostcard: '📸 Postcard',
    dockMore: '🎛️ More ▾',
    dockLess: '🎛️ Less ▴',
    dockResetCam: '↺ Camera',
    dockOwnerPortal: '🔑 Licenses · Owner Setup',
    dockNeuroVoice: '🧠 Neuro-Voice Foundation',
    dockNeuroHud: '📌 Mini-HUD',
    dockSynapsesFloat: '⚡ 3D Synapses',
    dockSynapsesLab: '⚡ Synapses Lab',
    dockTraySynapses: 'Synapses:',
    navOwnerPortal: '🏛️ Licenses & Owner Setup',
    dockPlasmaOn: '⚡ Plasma: ON',
    dockPlasmaOff: '⚡ Plasma: OFF',
    dockTrickFlip: '🤸 Frontflip',
    dockTrickCork: '🌀 Corkscrew',
    dockTrickDance: '⭐ Star Dance',
    dockSceneStudio: 'Studio',
    dockSceneMultiverse: 'Multiverse',
    dockSceneMeadow: 'Cloud Sky',
    dockSceneHighrise: 'Cozy Desk',
    dockHairNatural: 'Natural',
    dockHairCrest: 'Crest',
    dockHairPuff: 'Puff',
    dockHairSleek: 'Sleek',
    dockTrayScenes: 'Scene:',
    dockTrayTricks: 'Tricks:',
    dockTrayFur: 'Fur:',
    cinemaExit: 'Exit Cinema Mode (ESC)',
    postcardReady: '3D Postcard Ready',
    postcardDownload: 'Download PNG',
    postcardClose: 'Close',
    postcardFilePrefix: 'Ekotone-3D-Postcard',
    welcomeKicker: 'PUBLIC GITHUB DEMO · PL / EN',
    welcomeTitle: 'Welcome to Ekotone 3D — Interactive Fur Simulator',
    welcomeSubtitle: 'Drag across the plush Ekotone to pet the fur, orbit the 3D camera, switch between Polish & English, toggle 1 or 2 creatures, or capture a PNG postcard.',
    welcomeF1Title: 'Tactile Fur Physics',
    welcomeF1Desc: '64 volumetric WebGL2 / GPGPU fur shells reacting to touch, wind, and studio lighting.',
    welcomeF2Title: '1 or 2 Creatures',
    welcomeF2Desc: 'Show or hide the mini Puffik companion with one click from the menu.',
    welcomeF3Title: 'Cinema Mode & PNG Postcard',
    welcomeF3Desc: 'Press H for a clean viewport or save a crisp PNG postcard snapshot.',
    welcomeF4Title: 'Pioneer Languages PL / EN',
    welcomeF4Desc: 'Switch effortlessly between Polish and English in the main menu for future models.',
    welcomeStart: 'Start 3D Demo',
    welcomeShowTwo: '🐾 Show 2 Creatures',
    welcomeAR: '📷 AR Camera',
    welcomeDismiss: 'Do not show again',
    hudDefaultLocked: 'Drag over Ekotone to pet · Click for joy · Switch PL/EN or “1/2 Creatures” in top bar',
    hudDefaultUnlocked: 'Owner Zone active · Pet Ekotone or drag Puffik in 3D · Press H for Cinema Mode',
    hudArActive: 'AR Camera live: tap to place Ekotone on a surface · Pet or tap creatures',
    hudJoy: 'Ekotone bounces happily!',
    hudSalto: 'Acrobatic 360° flip!',
    hudWave: 'Energy wave & breeze rippled across the fur!',
    hudSleepOn: 'Ekotone fell asleep peacefully · Click the creature or “Wake” to continue',
    hudSleepOff: 'Ekotone woke up full of energy!',
    hudTwoCreatures: '2 creatures active on stage: Ekotone & Mini Puffik!',
    hudOneCreature: '1 creature active on stage (Ekotone).',
    hudPostcardSaved: 'Saved 3D postcard: ',
    hudPostcardFail: 'Could not capture PNG postcard for this scene.',
    rgKicker: 'PUBLIC GITHUB RELEASE GATE · PL / EN HYBRID',
    rgTitle: 'Release Gate · Public Edition vs Owner Zone',
    rgClose: 'Close',
    rgTabPublic: '🌍 Public Release (GitHub)',
    rgTabOwner: '🔐 Owner Zone (Private)',
    rgTabOwnerOpen: '🔓 Owner Zone (Unlocked)',
    rgBadgePublic: 'PUBLIC DEMO',
    rgBadgeOwner: 'OWNER PREVIEW · UNLOCKED',
    rgHeroReadyTitle: 'Public GitHub Edition Ready — 100% Clean & Locked',
    rgHeroReadyDesc: 'GitHub visitors only see the 3D simulator, PL/EN switcher, “1/2 Creatures”, Quick Reactions, Cinema Mode, and PNG Postcards. Private keys and admin tools remain blocked.',
    rgHeroPreviewTitle: 'Owner preview modules currently unlocked',
    rgHeroPreviewDesc: 'Click “Lock All & Sign Release” before pushing to public GitHub to restore full public lock.',
    rgLockAllBtnReady: '🔒 Lock All & Sign Release',
    rgLockAllBtnFix: '🔒 Lock All & Sign (Fix Now)',
    rgToggleCreatures: 'Switch: 1 / 2 Creatures',
    rgCreaturesTwo: 'Current stage state: 2 Creatures (Ekotone + Mini Puffik)',
    rgCreaturesOne: 'Current stage state: 1 Creature (main Ekotone only)',
    rgColPublished: 'Published Publicly (For GitHub Visitors)',
    rgColBlocked: 'Blocked / Stripped Before GitHub',
    rgCountFeatures: 'features',
    rgCountModules: 'modules',
    rgTagPublic: 'PUBLIC',
    rgTagLocked: '🔒 LOCKED',
    rgTagPreview: '🔓 PREVIEW',
    rgAuditTitle: 'Cleanliness Audit & Cryptographic GitHub Seal',
    rgExportChecklist: 'Download Report JSON',
    rgCopySummary: 'Copy GitHub Checklist',
    rgCheatTitle: 'How PUBLIC_RELEASE_MODE & ADMIN_UNLOCK_SECRET Work (GitHub Guide PL/EN)',
    rgCheatPublicTitle: 'PUBLIC_RELEASE_MODE (Public Read / Safe Demo Switch)',
    rgCheatPublicDesc: 'Server-side safety flag. When set to true, visitors get the clean 3D demo only while private AI/extraction routes return HTTP 403.',
    rgCheatSecretTitle: 'ADMIN_UNLOCK_SECRET (Private Owner Unlock Secret)',
    rgCheatSecretDesc: 'Your private passphrase kept strictly in local .env (git-ignored). Unlocks Owner Zone via RAM-only HMAC-SHA256 Bearer session tokens.',
    rgCopyGithubMd: '📋 Copy Concise GitHub Block (.md)',
    rgCopyEnvTemplate: '📋 Copy .env Template',
    rgCertEmptyTitle: 'No signed release manifest yet',
    rgCertEmptyTag: 'UNSIGNED',
    rgCertEmptyDesc: 'Click “🔒 Lock All & Sign Release” to seal the public build with SHA-256 + ECDSA (plus server HMAC-SHA256 when signed in as owner).',
    rgCertSignedTitle: 'Public Release Certificate',
    rgCertSignedTag: 'CRYPTOGRAPHICALLY SIGNED',
    rgOwnerAuthTitleFirst: 'First-Run Owner Secret Setup',
    rgOwnerAuthTitleLogin: 'Owner Zone Sign-In',
    rgOwnerSecretLabelFirst: 'New owner secret (min. 6 characters):',
    rgOwnerSecretLabelLogin: 'Owner access secret (ADMIN_UNLOCK_SECRET):',
    rgOwnerSecretConfirm: 'Confirm secret:',
    rgOwnerSubmitFirst: '🔐 Set Secret & Unlock Zone',
    rgOwnerSubmitLogin: '🔓 Unlock Owner Zone',
    rgOwnerSignBtn: '✍️ Sign Release with Server Key (HMAC + ECDSA)',
    rgOwnerBackupBtn: '💾 Download Owner Private Backup (JSON)',
    rgOwnerLogoutBtn: '🔒 Lock & Sign Out for GitHub'
  }
};

/** @type {'pl' | 'en'} */
let currentLang = 'pl';
/** @type {Set<(lang: 'pl' | 'en') => void>} */
const listeners = new Set();

function loadInitialLang() {
  if (typeof localStorage !== 'undefined') {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'pl') {
        currentLang = saved;
      }
    } catch {}
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = currentLang;
  }
}

loadInitialLang();

export function getLang() {
  return currentLang;
}

/** @param {string} nextLang */
export function setLang(nextLang) {
  /** @type {'pl' | 'en'} */
  const normalized = nextLang === 'en' ? 'en' : 'pl';
  if (currentLang === normalized) return currentLang;
  currentLang = normalized;
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    } catch {}
  }
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.lang = currentLang;
  }
  listeners.forEach((fn) => {
    try {
      fn(currentLang);
    } catch {}
  });
  return currentLang;
}

export function toggleLang() {
  return setLang(currentLang === 'pl' ? 'en' : 'pl');
}

/** @param {(lang: 'pl' | 'en') => void} listener */
export function subscribeLang(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * @param {string} key
 * @param {string | null} [langOverride]
 * @returns {string}
 */
export function t(key, langOverride = null) {
  /** @type {'pl' | 'en'} */
  const lang = langOverride === 'en' || langOverride === 'pl' ? langOverride : currentLang;
  /** @type {Record<string, string>} */
  const dict = DICTIONARY[lang];
  /** @type {Record<string, string>} */
  const fallback = DICTIONARY.pl;
  return dict?.[key] ?? fallback[key] ?? key;
}

/**
 * @param {string} envId
 * @param {string | null} [langOverride]
 * @returns {string}
 */
export function getEnvDisplayName(envId, langOverride = null) {
  /** @type {'pl' | 'en'} */
  const lang = langOverride === 'en' || langOverride === 'pl' ? langOverride : currentLang;
  /** @type {Record<string, string>} */
  const envMap = ENV_NAMES[lang];
  /** @type {Record<string, string>} */
  const fallback = ENV_NAMES.pl;
  return envMap?.[envId] || fallback[envId] || envId;
}

export function getGithubSecurityMarkdownSnippet() {
  return [
    '## Security & Release Architecture (`PL` / `EN`)',
    '',
    '- **`PUBLIC_RELEASE_MODE=true`** *(Tryb Publicznego Odczytu / Public Read Mode)*:',
    '  - **PL:** Serwerowy wyłącznik bezpieczeństwa. Użytkownicy widzą czyste demo 3D (`1/2 Stworki`, Tryb Kino, Pocztówki PNG), a prywatne endpointy AI i narzędzia twórcy zwracają `403 PUBLIC_RELEASE_LOCKED`.',
    '  - **EN:** Server-side safety switch. Visitors get the clean 3D demo (`1/2 Creatures`, Cinema Mode, PNG Postcards) while private AI/dev routes stay locked (`403`).',
    '- **`ADMIN_UNLOCK_SECRET`** *(Tajny Klucz Właściciela / Owner Unlock Secret)*:',
    '  - **PL:** Prywatne hasło trzymane wyłącznie w lokalnym pliku `.env` (ignorowanym przez Git). Odblokowuje *Strefę Właściciela* przez token sesji `Bearer HMAC-SHA256` w pamięci RAM (nigdy w `localStorage`).',
    '  - **EN:** Private passphrase kept strictly in local `.env` (git-ignored). Unlocks the *Owner Zone* with a RAM-only `HMAC-SHA256` Bearer token.'
  ].join('\n');
}

export function getEnvTemplateSnippet() {
  return [
    '# Port serwera / Server port',
    'PORT=3000',
    '',
    '# Tryb publicznego odczytu (true = czyste demo GitHub, prywatne API odcięte)',
    '# Public read/demo mode (true = clean GitHub demo, private routes locked)',
    'PUBLIC_RELEASE_MODE=true',
    '',
    '# Tajny klucz właściciela — ustaw wyłącznie lokalnie w .env (nigdy nie commituj)',
    '# Private owner unlock secret — keep strictly in local .env (never commit)',
    'ADMIN_UNLOCK_SECRET=',
    '',
    '# Opcjonalny klucz Gemini po stronie serwera / Optional server-side key',
    'GEMINI_API_KEY='
  ].join('\n');
}
