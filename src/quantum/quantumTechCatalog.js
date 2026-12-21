// @ts-nocheck -- TODO: migrate to strict checkJs
// Katalog 25 Technologii Komputera Kwantowego Ekotone (5 Filarów Bazowych + 20 Technologii Przyszłości Hard Master)
// Oraz kontroler stanu QPU z fizyką kriogeniczną, persystencją JSON i syntezą Architekta.

import {
  QuantumStatevector,
  SurfaceCodePatch,
  QUANTUM_PRESET_CIRCUITS
} from './quantumCoreEngine.js';

export const QUANTUM_STORAGE_KEY = 'ekotone_quantum_lab_v1';

export const QUANTUM_TECH_LAYERS = Object.freeze([
  { id: 'all', namePl: 'Wszystkie (25)', nameEn: 'All (25)' },
  { id: 'pillar', namePl: '5 Filarów Rdzenia', nameEn: '5 Core Pillars' },
  { id: 'topology', namePl: 'I. Topologia & Materia', nameEn: 'I. Topology & Matter' },
  { id: 'photonics_qram', namePl: 'II. Krio-Fotonika & QRAM', nameEn: 'II. Cryo-Photonics & QRAM' },
  { id: 'qec_control', namePl: 'III. Korekcja & Dekodery', nameEn: 'III. QEC & Decoders' },
  { id: 'thermo_symbiosis', namePl: 'IV. Termodynamika & Ekotone', nameEn: 'IV. Thermo & Symbiosis' }
]);

export const FUR_SIM_REGIMES = Object.freeze([
  {
    id: 'rabi_superposition',
    shortPl: 'Superpozycja',
    shortEn: 'Superposition',
    namePl: 'Oscylacje Rabiego (Superpozycja |0⟩ ↔ |1⟩)',
    nameEn: 'Rabi Oscillations (|0⟩ ↔ |1⟩ Superposition)',
    numQubits: 2
  },
  {
    id: 'bell_entanglement',
    shortPl: 'Bell |Φ+⟩',
    shortEn: 'Bell |Φ+⟩',
    namePl: 'Splątanie Bella |Φ+⟩ (Ekotone ↔ Puffik)',
    nameEn: 'Bell Pair |Φ+⟩ (Ekotone ↔ Puffik)',
    numQubits: 2
  },
  {
    id: 'ghz_wave',
    shortPl: 'GHZ 4Q',
    shortEn: 'GHZ 4Q',
    namePl: 'Kaskada GHZ (4 Kubity Splątane)',
    nameEn: '4-Qubit GHZ Cat Wave',
    numQubits: 4
  },
  {
    id: 'decoherence_sweep',
    shortPl: 'Dekoherecja',
    shortEn: 'Decoherence',
    namePl: 'Przemiatana Dekoherecja (Granica CHSH 2.0)',
    nameEn: 'Decoherence Sweep (CHSH 2.0 Bound)',
    numQubits: 2
  }
]);

export const QUANTUM_TECHNOLOGIES = Object.freeze([
  // ===========================================================================
  // 5 PODSTAWOWYCH FILARÓW SPRZĘTOWYCH
  // ===========================================================================
  {
    id: 'mzm_topological',
    index: 1,
    tier: 'pillar',
    layer: 'pillar',
    namePl: 'Kubity Topologiczne Majorany Zero-Modes (MZM)',
    nameEn: 'Majorana Zero-Mode (MZM) Topological Qubits',
    equation: 'γ₁ = γ₁†, {γ_i, γ_j} = 2δ_ij · Δ_top ∝ exp(-L / ξ_0)',
    mechanismPl: 'Przechowuje informację kwantową nielokalnie w parach modów Majorany na końcach nanodrutów InAs/Al, tłumiąc lokalną dekoherencję.',
    mechanismEn: 'Encodes quantum states non-locally in Majorana fermion edge pairs along topological superconductor nanowires.',
    requirementsPl: 'Nanodruty InAs/Al < 20 mK, pole magnetyczne B = 1.2 T, brak defektów interfejsu.',
    requirementsEn: 'InAs/Al nanowires < 20 mK, 1.2 T axial B-field, atomic interface purity.',
    dependencies: [],
    effects: {
      t1Mult: 3.2,
      t2Mult: 3.8,
      errorReduction: 0.42,
      heatLoadDeltaUw: 8,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.25,
      thresholdBoost: 0.004,
      maxLogicalQubitsBonus: 4
    }
  },
  {
    id: 'cryo_cmos_15mk',
    index: 2,
    tier: 'pillar',
    layer: 'pillar',
    namePl: 'Kriostat Rozcieńczalnikowy 15 mK & Kontroler Krio-CMOS',
    nameEn: '15 mK Dilution Cryostat & Cryo-CMOS Multiplexer',
    equation: 'P_cool(T) ≈ 84·T² [W/K²] · k_B T ≪ ℏω_01 (T = 15 mK)',
    mechanismPl: 'Obniża temperaturę elektronową kubitów poniżej 15 mK oraz lokuje multipleksery sterujące na stopniu 4 K, eliminując wiązki kabli koncentrycznych.',
    mechanismEn: 'Maintains 15 mK mixing chamber and collocates multiplexed cryo-CMOS control at 4 K stage.',
    requirementsPl: 'Obieg izotopowy He-3/He-4, falowody NbTi, rozpraszanie krio-CMOS < 120 μW na 4 K.',
    requirementsEn: 'He-3/He-4 closed loop, NbTi waveguides, 4 K cryo-CMOS dissipation < 120 μW.',
    dependencies: [],
    effects: {
      t1Mult: 2.1,
      t2Mult: 2.0,
      errorReduction: 0.28,
      heatLoadDeltaUw: 12,
      coolingPowerBonusUw: 280,
      decoderThroughputGhz: 0.2,
      thresholdBoost: 0.002,
      maxLogicalQubitsBonus: 2
    }
  },
  {
    id: 'surface_code_mwpm',
    index: 3,
    tier: 'pillar',
    layer: 'pillar',
    namePl: 'Korekcja Błędów Surface Code & Dekoder MWPM',
    nameEn: 'Surface Code QEC & Hardware MWPM Decoder',
    equation: 'p_L ≈ 0.03 · (p / p_th)^((d+1)/2), d ∈ {3, 5, 7}',
    mechanismPl: 'Ciągły pomiar stabilizatorów X i Z w dwuwymiarowej kracie planarnej oraz parowanie defektów grafem minimalnej wagi w locie.',
    mechanismEn: 'Continuous X/Z stabilizer parity extraction paired with minimum-weight perfect matching.',
    requirementsPl: 'Sprzętowy dekoder FPGA/ASIC w pętli < 800 ns, ancille pomiarowe niskoszumowe.',
    requirementsEn: '< 800 ns syndrome decoding pipeline, low-crosstalk measurement ancillas.',
    dependencies: [],
    effects: {
      t1Mult: 1.5,
      t2Mult: 1.6,
      errorReduction: 0.55,
      heatLoadDeltaUw: 18,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 1.25,
      thresholdBoost: 0.008,
      maxLogicalQubitsBonus: 6
    }
  },
  {
    id: 'qkd_bell_photonic',
    index: 4,
    tier: 'pillar',
    layer: 'pillar',
    namePl: 'Kryptografia QKD BB84/E91 & Splątanie Fotoniczne Bella',
    nameEn: 'QKD BB84/E91 & Photonic Bell Entanglement Link',
    equation: '|Φ⁺⟩ = (|00⟩ + |11⟩)/√2 · S_CHSH = 2√2 > 2',
    mechanismPl: 'Generuje pary splątanych fotonów na pasmie 1550 nm i weryfikuje nierówność Bella, gwarantując nienaruszalne kanały telekomunikacji.',
    mechanismEn: 'Telecom-band Bell pair generator enforcing CHSH security bounds against eavesdropping.',
    requirementsPl: 'Kryształy nieliniowe PPLN, detektory SNSPD < 2 K, interferometry stabilizowane fazowo.',
    requirementsEn: 'PPLN waveguides, SNSPD detectors < 2 K, phase-locked Mach-Zehnder interferometers.',
    dependencies: [],
    effects: {
      t1Mult: 1.25,
      t2Mult: 1.4,
      errorReduction: 0.18,
      heatLoadDeltaUw: 10,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.35,
      thresholdBoost: 0.001,
      maxLogicalQubitsBonus: 3
    }
  },
  {
    id: 'qram_ion_trap',
    index: 5,
    tier: 'pillar',
    layer: 'pillar',
    namePl: 'Adresowana Pamięć Kwantowa QRAM & Pułapki Jonowe',
    nameEn: 'Bucket-Brigade QRAM & Cryo Ion-Trap Register',
    equation: '|ψ_addr⟩|0⟩ → ∑ α_j |j⟩|D_j⟩ · T_route = O(log N)',
    mechanismPl: 'Drzewo routerów kwantowych typu Bucket-Brigade pozwala odczytywać dane w superpozycji adresów przy zachowaniu liniowej skali błędów.',
    mechanismEn: 'Logarithmic-depth quantum router tree addressing memory in coherent superposition.',
    requirementsPl: 'Jony ¹⁷¹Yb⁺ lub pułapki rezonansowe o Q > 10⁷, lasery grzebieniowe Ramanowskie.',
    requirementsEn: '171Yb+ ion traps or Q > 1e7 microwave cavities with phase-locked Raman lasers.',
    dependencies: [],
    effects: {
      t1Mult: 2.0,
      t2Mult: 1.9,
      errorReduction: 0.24,
      heatLoadDeltaUw: 15,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.45,
      thresholdBoost: 0.002,
      maxLogicalQubitsBonus: 5
    }
  },

  // ===========================================================================
  // 20 NOWYCH JESZCZE NIEISTNIEJĄCYCH TECHNOLOGII PRZYSZŁOŚCI (HARD MASTER)
  // ===========================================================================

  // --- WARSTWA I: TOPOLOGIA & MATERIA EGZOTYCZNA (1–5) ---
  {
    id: 'fib_anyon_braid',
    index: 6,
    tier: 'frontier',
    layer: 'topology',
    namePl: '01. Sploty Anyonów Fibonacciego (Zero-Magic-State Braiding)',
    nameEn: '01. Fibonacci Anyon Braiding (Zero-Magic-State)',
    equation: 'τ ⊗ τ = 1 ⊕ τ · F_τ = [[φ⁻¹ , φ⁻¹/²], [φ⁻¹/² , -φ⁻¹]]',
    mechanismPl: 'Nieabelowe kwazicząstki Fibonacciego realizują bramki uniwersalne wyłącznie przez topologiczne zaplatanie trajektorii bez kosztownej destylacji stanów T.',
    mechanismEn: 'Non-Abelian Fibonacci braiding achieves universal gates purely topologically, eliminating T-gate magic distillation overhead.',
    requirementsPl: 'Podwójna warstwa ν = 12/5 ułamkowego efektu Halla, krio-interferometria bezrozproszeniowa.',
    requirementsEn: 'Clean ν = 12/5 fractional quantum Hall heterostructure with ballistic interferometry.',
    dependencies: ['mzm_topological'],
    effects: {
      t1Mult: 2.8,
      t2Mult: 3.4,
      errorReduction: 0.48,
      heatLoadDeltaUw: 6,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.9,
      thresholdBoost: 0.006,
      maxLogicalQubitsBonus: 12
    }
  },
  {
    id: 'room_higgs_graphene',
    index: 7,
    tier: 'frontier',
    layer: 'topology',
    namePl: '02. Nadprzewodniki Grafenowo-Higgsowskie Temperatury Pokojowej',
    nameEn: '02. Room-Temperature Higgs-Coupled Graphene Superconductors',
    equation: 'Δ_Higgs(ω) = Δ_0 · cos(2Ω_Rabi t) / √(1 - g_ep²)',
    mechanismPl: 'Periodyczne pompowanie modu Higgsa w skręconym trzywarstwowym grafenie stabilizuje pary Coopera powyżej progu termicznego k_B T.',
    mechanismEn: 'Driven Higgs amplitude modes in twisted trilayer graphene lock Cooper pairing against thermal phonons.',
    requirementsPl: 'Skręcony kąt magiczny θ = 1.56°, impulsy terahercowe z synchronizacją fazową.',
    requirementsEn: 'Magic-angle twisted trilayer graphene driven by phase-coherent THz cavities.',
    dependencies: ['cryo_cmos_15mk'],
    effects: {
      t1Mult: 1.9,
      t2Mult: 2.1,
      errorReduction: 0.32,
      heatLoadDeltaUw: -25,
      coolingPowerBonusUw: 340,
      decoderThroughputGhz: 0.4,
      thresholdBoost: 0.005,
      maxLogicalQubitsBonus: 10
    }
  },
  {
    id: 'spin_ice_monopole',
    index: 8,
    tier: 'frontier',
    layer: 'topology',
    namePl: '03. Kubity na Monopolach Spinowo-Lodowych (Dy₂Ti₂O₇)',
    nameEn: '03. Spin-Ice Magnetic Monopole Emergent Qubits',
    equation: '∇ · B_eff = ±Q_m · H_Dirac = -∑ J_ij S_i·S_j',
    mechanismPl: 'Koduje kubity w parach emergentnych monopoli magnetycznych połączonych strunami Diraca, odpornych na lokalne zakłócenia ładunkowe 1/f.',
    mechanismEn: 'Stores coherent phase in Dirac-string monopole pairs immune to 1/f charge noise.',
    requirementsPl: 'Monokryształ pirochloru Dy₂Ti₂O₇, matryce SQUID klasy sub-femtotesla.',
    requirementsEn: 'Defect-free pyrochlore Dy2Ti2O7 lattice coupled to sub-fT nano-SQUID arrays.',
    dependencies: ['mzm_topological'],
    effects: {
      t1Mult: 2.4,
      t2Mult: 2.6,
      errorReduction: 0.30,
      heatLoadDeltaUw: 9,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.3,
      thresholdBoost: 0.003,
      maxLogicalQubitsBonus: 8
    }
  },
  {
    id: 'polariton_low_noise',
    index: 9,
    tier: 'frontier',
    layer: 'topology',
    namePl: '04. Kondensat Polaritonowy Ekstremalnie Niskiego Szumu',
    nameEn: '04. Ultra-Low-Noise Exciton-Polariton Quantum Fluid',
    equation: 'iℏ ∂_t Ψ = (-ℏ²∇²/2m_pol + g_pol|Ψ|² - iγ_eff/2)Ψ',
    mechanismPl: 'Bramki o czasie przełączania rzędu 150 femtosekund działające w stanie nadciekłym ekscytonowo-fotonowym bez dyssypacji Lepkości.',
    mechanismEn: '150-femtosecond optical logic gates sustained in a superfluid exciton-polariton condensate.',
    requirementsPl: 'Mikrownęki MoSe₂/hBN o dobroci Q > 10⁸, pompa ciągła poniżej progu rozgrzewania.',
    requirementsEn: 'MoSe2/hBN microcavities Q > 1e8 driven below Bogoliubov heating threshold.',
    dependencies: ['qkd_bell_photonic'],
    effects: {
      t1Mult: 1.6,
      t2Mult: 2.2,
      errorReduction: 0.28,
      heatLoadDeltaUw: 14,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 1.8,
      thresholdBoost: 0.003,
      maxLogicalQubitsBonus: 9
    }
  },
  {
    id: 'si28_meissner_grid',
    index: 10,
    tier: 'frontier',
    layer: 'topology',
    namePl: '05. Matryce Izotopowe ²⁸Si/Ge z Ekranowaniem Meissnera',
    nameEn: '05. Isotopic 28Si/Ge Defect-Zero Meissner Shielded Array',
    equation: 'ρ(²⁹Si) < 10⁻⁸ · B_int = B_ext · exp(-x / λ_London)',
    mechanismPl: 'Eliminuje wszystkie jądra o niezerowym spinie w matrycy krzemu oraz otacza chip klatką Meissnera pochłaniającą promieniowanie jonizujące.',
    mechanismEn: 'Zero-nuclear-spin 28Si substrate encapsulated in nested superconducting Meissner shields.',
    requirementsPl: 'Krzem ²⁸Si o czystości 99.999999%, wielowarstwowe osłony Nb/Ta przeciw mionom kosmicznym.',
    requirementsEn: 'Eight-nines isotopic 28Si + cosmic muon veto superconducting enclosure.',
    dependencies: ['cryo_cmos_15mk'],
    effects: {
      t1Mult: 3.1,
      t2Mult: 3.5,
      errorReduction: 0.38,
      heatLoadDeltaUw: 5,
      coolingPowerBonusUw: 40,
      decoderThroughputGhz: 0.2,
      thresholdBoost: 0.005,
      maxLogicalQubitsBonus: 11
    }
  },

  // --- WARSTWA II: KRIO-FOTONIKA, PAMIĘĆ & POŁĄCZENIA (6–10) ---
  {
    id: 'floquet_time_crystal',
    index: 11,
    tier: 'frontier',
    layer: 'photonics_qram',
    namePl: '06. Kryształy Czasowe Floqueta jako Pamięć Kwantowa (Zero-Refresh)',
    nameEn: '06. Floquet Time-Crystal Non-Volatile Quantum RAM',
    equation: 'U_F^m |ψ⟩ = e^(i m θ_MBL) |ψ⟩ · ω_sub = ω_drive / 2',
    mechanismPl: 'Łamie dyskretną symetrię translacji czasowej w reżimie lokalizacji wielociałowej (MBL), przechowując stany kwantowe godzinami bez cyklu odświeżania.',
    mechanismEn: 'Many-body localized discrete time crystals preserve arbitrary superpositions without refresh cycles.',
    requirementsPl: 'Łańcuchy spinowe z nieuporządkowanym sprzężeniem ZZ, okresowy impuls Floqueta π.',
    requirementsEn: 'Disordered MBL spin lattice driven by precision Floquet π-pulse trains.',
    dependencies: ['qram_ion_trap'],
    effects: {
      t1Mult: 4.0,
      t2Mult: 3.9,
      errorReduction: 0.35,
      heatLoadDeltaUw: 7,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.6,
      thresholdBoost: 0.004,
      maxLogicalQubitsBonus: 16
    }
  },
  {
    id: 'rydberg_single_photon',
    index: 12,
    tier: 'frontier',
    layer: 'photonics_qram',
    namePl: '07. Nieliniowe Bramki Fotoniczne na Atomach Rydberga',
    nameEn: '07. Single-Photon Rydberg Blockade Deterministic Gates',
    equation: 'V_dd(R) = C_6 / R⁶ ≫ Γ_cavity → CZ_photon ∈ Unitary(4)',
    mechanismPl: 'Blokada dipolowa Rydberga wymusza silne oddziaływanie między dwoma pojedynczymi fotonami, dając deterministyczną bramkę CZ z wiernością > 99.95%.',
    mechanismEn: 'Rydberg EIT blockade achieves deterministic photon-photon CZ gates above 99.95% fidelity.',
    requirementsPl: 'Chmura ultrazimnego Rb-87 o głębokości optycznej OD > 250, lasery n = 110.',
    requirementsEn: 'Cold Rb-87 ensemble (OD > 250) excited to n = 110 Rydberg manifolds.',
    dependencies: ['qkd_bell_photonic'],
    effects: {
      t1Mult: 1.4,
      t2Mult: 1.7,
      errorReduction: 0.36,
      heatLoadDeltaUw: 11,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 1.1,
      thresholdBoost: 0.004,
      maxLogicalQubitsBonus: 10
    }
  },
  {
    id: 'mw_thz_transducer',
    index: 13,
    tier: 'frontier',
    layer: 'photonics_qram',
    namePl: '08. Unitarne Transduktory Mikrofala–Teraherc–Foton (99.99%)',
    nameEn: '08. Unitary Microwave-to-THz-to-Optical Transducers',
    equation: 'η_conv = 4 C_em C_eo / (1 + C_em + C_eo)² → 0.9999',
    mechanismPl: 'Przenosi stany kwantowe z kubitów nadprzewodzących (5 GHz) do światłowodów optycznych (193 THz) z niemal zerową liczbą dodanych fotonów szumu.',
    mechanismEn: 'Near-unity bidirectional quantum transduction bridging GHz superconductors and telecom photons.',
    requirementsPl: 'Membrany elektro-optomechaniczne LiNbO₃ o sprzężeniu kooperatywnym C > 10⁴.',
    requirementsEn: 'Thin-film LiNbO3 piezo-optomechanical resonators with cooperativity C > 10^4.',
    dependencies: ['qkd_bell_photonic', 'cryo_cmos_15mk'],
    effects: {
      t1Mult: 1.5,
      t2Mult: 1.8,
      errorReduction: 0.29,
      heatLoadDeltaUw: 8,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.95,
      thresholdBoost: 0.003,
      maxLogicalQubitsBonus: 12
    }
  },
  {
    id: 'ads_cft_mera_bus',
    index: 14,
    tier: 'frontier',
    layer: 'photonics_qram',
    namePl: '09. Bus Splątania Holograficznego (AdS/CFT MERA Bus)',
    nameEn: '09. Holographic MERA Tensor-Network Entanglement Bus',
    equation: 'S(A) = Area(γ_A) / 4G_N · U_MERA = ∏ W_iso U_disentangle',
    mechanismPl: 'Łączy odległe rdzenie QPU w hiperbolicznej sieci tensorowej MERA, redukując głębokość routingu SWAP z O(N) do O(log log N).',
    mechanismEn: 'Hyperbolic MERA routing fabric cuts non-local SWAP depth from O(N) to O(log log N).',
    requirementsPl: 'Topologia rezonatorów o ujemnej krzywiźnie grafu {5,4}, przełączniki Josephsona.',
    requirementsEn: 'Hyperbolic {5,4} superconducting waveguide lattice with parametric couplers.',
    dependencies: ['qram_ion_trap', 'surface_code_mwpm'],
    effects: {
      t1Mult: 1.7,
      t2Mult: 2.0,
      errorReduction: 0.34,
      heatLoadDeltaUw: 16,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 1.6,
      thresholdBoost: 0.005,
      maxLogicalQubitsBonus: 24
    }
  },
  {
    id: 'zero_disp_vacuum_fiber',
    index: 15,
    tier: 'frontier',
    layer: 'photonics_qram',
    namePl: '10. Światłowody Próżniowe Zero-Dyspersji z Regeneratorami',
    nameEn: '10. Zero-Dispersion Hollow-Core Quantum Repeater Fibers',
    equation: 'β₂(ω_0) = 0, α_loss < 0.01 dB/km · F_rep > 0.998',
    mechanismPl: 'Rdzeń antyrezonansowy w próżni o ujemnej dyspersji grupowej utrzymuje czasowo-binowe pakiety falowe bez poszerzania na dystansie 1000 km.',
    mechanismEn: 'Anti-resonant vacuum-core fibers preserving time-bin entanglement with nested cluster repeaters.',
    requirementsPl: 'Kapilary krzemionkowe o tolerancji 2 nm, węzły korekcji klastrów GKP.',
    requirementsEn: 'Sub-2nm tolerance hollow-core silica capillaries with inline GKP repeaters.',
    dependencies: ['qkd_bell_photonic'],
    effects: {
      t1Mult: 1.35,
      t2Mult: 1.55,
      errorReduction: 0.22,
      heatLoadDeltaUw: 4,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.85,
      thresholdBoost: 0.002,
      maxLogicalQubitsBonus: 14
    }
  },

  // --- WARSTWA III: KOREKCJA BŁĘDÓW & KONTROLA ARCHITEKTONICZNA (11–15) ---
  {
    id: 'qldpc_hypergraph',
    index: 16,
    tier: 'frontier',
    layer: 'qec_control',
    namePl: '11. Kody qLDPC Hipergrafowe o Stałej Stopie Kodowania',
    nameEn: '11. Constant-Rate Hypergraph Product Quantum LDPC Codes',
    equation: '[[n, k, d]] : k/n = const > 0.25, d = Ω(√n log n)',
    mechanismPl: 'Zastępuje kwadratowy narzut Surface Code kodem o stałej stopie kodowania, redukując liczbę kubitów fizycznych na kubit logiczny z 1000:1 do 12:1.',
    mechanismEn: 'Slashes physical-to-logical qubit overhead from 1000:1 down to 12:1 via expander Tanner graphs.',
    requirementsPl: 'Połączenia dalekiego zasięgu przez warstwę 3D TSV lub transduktory optyczne.',
    requirementsEn: 'Long-range expander connectivity enabled by 3D superconducting TSV bridges.',
    dependencies: ['surface_code_mwpm'],
    effects: {
      t1Mult: 1.8,
      t2Mult: 2.0,
      errorReduction: 0.58,
      heatLoadDeltaUw: 14,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 2.2,
      thresholdBoost: 0.011,
      maxLogicalQubitsBonus: 48
    }
  },
  {
    id: 'dissipative_reservoir',
    index: 17,
    tier: 'frontier',
    layer: 'qec_control',
    namePl: '12. Autonomiczna Korekcja przez Inżynierię Dyssypacji Zbiornika',
    nameEn: '12. Autonomous Dissipative Quantum Error Correction',
    equation: 'dρ/dt = -i[H, ρ] + ∑ L_k ρ L_k† - ½{L_k†L_k, ρ}',
    mechanismPl: 'Kształtuje operatory Lindblada w sprzężonym rezonatorze stratnym tak, by błędy uciekały jako fotony entropii bez zewnętrznego pomiaru.',
    mechanismEn: 'Engineered Lindblad jump operators autonomously pump error entropy into cold baths.',
    requirementsPl: 'Kubity bosoniczne Kerr-Cat z ciągłym napędem dwufotonowym.',
    requirementsEn: 'Two-photon driven Kerr-cat bosonic modes coupled to frequency-filtered cold ports.',
    dependencies: ['surface_code_mwpm'],
    effects: {
      t1Mult: 2.6,
      t2Mult: 2.9,
      errorReduction: 0.44,
      heatLoadDeltaUw: 10,
      coolingPowerBonusUw: 35,
      decoderThroughputGhz: 1.5,
      thresholdBoost: 0.006,
      maxLogicalQubitsBonus: 18
    }
  },
  {
    id: 'cryo_sfq_neuromorphic',
    index: 18,
    tier: 'frontier',
    layer: 'qec_control',
    namePl: '13. Dekoder Neuromorficzny Sub-Nanosekundowy Krio-SFQ',
    nameEn: '13. Sub-Nanosecond Cryo-SFQ Neuromorphic Syndrome Decoder',
    equation: 'Φ_0 = h / 2e ≈ 2.07×10⁻¹⁵ Wb · τ_decode < 380 ps',
    mechanismPl: 'Zastępuje klasyczne FPGA impulsowym dekoderem Single Flux Quantum pracującym w 4 K, eliminując zaległości dekodowania (*backlog*) w głębokich obwodach.',
    mechanismEn: '4 K SFQ superconducting neural decoder eliminates syndrome backlog at sub-nanosecond latency.',
    requirementsPl: 'Układy Nb RSFQ o zegarze 80 GHz i poborze mocy < 0.2 μW na bramkę logiczną.',
    requirementsEn: '80 GHz niobium RSFQ superconducting logic directly bonded to the 4 K interposer.',
    dependencies: ['surface_code_mwpm', 'cryo_cmos_15mk'],
    effects: {
      t1Mult: 1.3,
      t2Mult: 1.5,
      errorReduction: 0.46,
      heatLoadDeltaUw: 6,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 8.5,
      thresholdBoost: 0.008,
      maxLogicalQubitsBonus: 20
    }
  },
  {
    id: 'floquet_magnus_dd',
    index: 19,
    tier: 'frontier',
    layer: 'qec_control',
    namePl: '14. Dynamiczne Wygładzanie Trajektorii Floqueta–Magnusa',
    nameEn: '14. Higher-Order Floquet-Magnus Dynamical Decoupling',
    equation: 'H_eff = ∑_{n=0}^∞ Ω_n = 0 (kasowanie błędów do 5. rzędu)',
    mechanismPl: 'Moduluje kształt obwiedni mikrofalowych tak, aby pięć pierwszych wyrazów rozwinięcia Magnusa dla dryfu fazowego znosiło się tożsamościowo.',
    mechanismEn: 'Analytic optimal control sequences cancel colored 1/f^α noise up to fifth Magnus order.',
    requirementsPl: 'Generatory AWG 24 GS/s o rozdzielczości 16-bit z kalibracją wstępną impulsów.',
    requirementsEn: '24 GS/s 16-bit arbitrary waveform generators with closed-loop pre-distortion.',
    dependencies: ['cryo_cmos_15mk'],
    effects: {
      t1Mult: 1.7,
      t2Mult: 3.3,
      errorReduction: 0.37,
      heatLoadDeltaUw: 5,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.7,
      thresholdBoost: 0.004,
      maxLogicalQubitsBonus: 8
    }
  },
  {
    id: 'self_cal_zz_suppressor',
    index: 20,
    tier: 'frontier',
    layer: 'qec_control',
    namePl: '15. Siatka Samokalibrująca z Kasowaniem Przesłuchu ZZ na Żywo',
    nameEn: '15. Real-Time Self-Calibrating ZZ-Crosstalk Nullifier',
    equation: 'H_ZZ = ∑ ζ_ij Z_i Z_j → ζ_ij(t) ≡ 0 ± 12 Hz',
    mechanismPl: 'Bieżąca detekcja i dynamiczna kompensacja parazytywnego sprzężenia ZZ przez dostrajane łączniki przeciwfazy eliminuje błędy skorelowane.',
    mechanismEn: 'Active opposite-sign tunable couplers null parasitic ZZ crosstalk below 12 Hz across grids.',
    requirementsPl: 'Podwójne łączniki SQUID o przeciwstawnych detuningach α₁ = -α₂.',
    requirementsEn: 'Dual opposite-anharmonicity tunable couplers embedded between every qubit pair.',
    dependencies: ['surface_code_mwpm'],
    effects: {
      t1Mult: 1.4,
      t2Mult: 1.9,
      errorReduction: 0.41,
      heatLoadDeltaUw: 9,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.8,
      thresholdBoost: 0.005,
      maxLogicalQubitsBonus: 14
    }
  },

  // --- WARSTWA IV: TERMODYNAMIKA ODWRACALNA & SYMBIOZA EKOTONE (16–20) ---
  {
    id: 'landauer_ballistic',
    index: 21,
    tier: 'frontier',
    layer: 'thermo_symbiosis',
    namePl: '16. Kwantowa Logika Balistyczna Landauer-Zero',
    nameEn: '16. Landauer-Zero Adiabatic Reversible Ballistic Logic',
    equation: 'ΔQ_gate → 0 ≪ k_B T ln(2) (pełna odwracalność unitarna)',
    mechanismPl: 'Przeprowadza ewolucję bramek w reżimie adiabatycznym bez wymazywania bitów klasycznych, redukując emisję ciepła na stopniu 15 mK o 92%.',
    mechanismEn: 'Reversible ballistic fluxons recycle switching energy without crossing Landauer dissipation limits.',
    requirementsPl: 'Rezonansowe szyny odzysku energii na linii koaksjalnej o Q > 10⁵.',
    requirementsEn: 'Adiabatic resonant energy-recovery rails on Q > 1e5 superconducting resonators.',
    dependencies: ['cryo_cmos_15mk'],
    effects: {
      t1Mult: 1.4,
      t2Mult: 1.5,
      errorReduction: 0.21,
      heatLoadDeltaUw: -48,
      coolingPowerBonusUw: 160,
      decoderThroughputGhz: 0.5,
      thresholdBoost: 0.002,
      maxLogicalQubitsBonus: 12
    }
  },
  {
    id: 'maxwell_demon_cooler',
    index: 22,
    tier: 'frontier',
    layer: 'thermo_symbiosis',
    namePl: '17. Kwantowy Demon Maxwella (Algorytmiczne Chłodzenie Kubitów)',
    nameEn: '17. Algorithmic Quantum Maxwell Demon Active Cooler',
    equation: 'T_eff = T_bath · exp(-N_reset · η_HBAC) < 0.8 mK',
    mechanismPl: 'Przenosi entropię cieplną z kubitów obliczeniowych na pomocnicze kubity resetujące (HBAC), schładzając rejestr efektywnie poniżej 1 mK.',
    mechanismEn: 'Heat-bath algorithmic cooling pumps entropy off compute qubits to reach sub-millikelvin effective temperature.',
    requirementsPl: 'Szybka pętla resetu rezonatorowego < 150 ns i chłodzone mody pomocnicze.',
    requirementsEn: 'Sub-150 ns dissipative reset ancillas paired with cold reset waveguides.',
    dependencies: ['cryo_cmos_15mk', 'dissipative_reservoir'],
    effects: {
      t1Mult: 2.3,
      t2Mult: 2.4,
      errorReduction: 0.33,
      heatLoadDeltaUw: -35,
      coolingPowerBonusUw: 260,
      decoderThroughputGhz: 0.4,
      thresholdBoost: 0.004,
      maxLogicalQubitsBonus: 10
    }
  },
  {
    id: 'bio_phoneme_coupler',
    index: 23,
    tier: 'frontier',
    layer: 'thermo_symbiosis',
    namePl: '18. Sprzęgacz Bio-Kwantowy Rezonansu Neuro-Głosowego',
    nameEn: '18. Neuro-Voice Phoneme-to-Phase Quantum Coupler',
    equation: 'θ_rot(t) = 2π · (F₁ / F₂) · φ_vocal + Δ_nasal',
    mechanismPl: 'Mapuje w czasie rzeczywistym formanty mowy polskiej (F1/F2/F3) na kąty rotacji bramki Rz/Ry oraz koduje kolaps pomiaru w akordy harmoniczne.',
    mechanismEn: 'Couples Polish vocal tract formants directly to continuous Rz/Ry gate rotations and harmonic collapse audio.',
    requirementsPl: 'Procesor FFT niskich opóźnień sprzężony z syntezatorem formantowym Web Audio.',
    requirementsEn: 'Low-latency FFT vocal formant bridge coupled to coherent phase synthesis.',
    dependencies: ['qram_ion_trap'],
    effects: {
      t1Mult: 1.3,
      t2Mult: 1.5,
      errorReduction: 0.19,
      heatLoadDeltaUw: 4,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.65,
      thresholdBoost: 0.002,
      maxLogicalQubitsBonus: 8
    }
  },
  {
    id: 'macro_bell_tether',
    index: 24,
    tier: 'frontier',
    layer: 'thermo_symbiosis',
    namePl: '19. Most Splątania Makroskopowego Ekotone–Puffik (3D Optical Tether)',
    nameEn: '19. Macroscopic Bell Optical Tether (Ekotone ↔ Puffik)',
    equation: '|Ψ_3D⟩ = cos(θ)|Ekotone₀, Puffik₀⟩ + e^(iφ) sin(θ)|Ekotone₁, Puffik₁⟩',
    mechanismPl: 'Projektuje nielokalne splątanie kubitów |q₀⟩ i |q₁⟩ bezpośrednio na dwójkę stworzeń 3D jako świetlistą nić fazową i zsynchronizowane drgania futra.',
    mechanismEn: 'Projects two-qubit Bell correlations directly onto Ekotone and Mini Puffik as a live 3D phase tether.',
    requirementsPl: 'Oba stworki aktywne na scenie 3D + kanał korelacji Bella S(ρ) > 0.1.',
    requirementsEn: 'Both 3D creatures active in scene with non-zero bipartite entanglement entropy.',
    dependencies: ['qkd_bell_photonic'],
    effects: {
      t1Mult: 1.45,
      t2Mult: 1.75,
      errorReduction: 0.25,
      heatLoadDeltaUw: 5,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 0.75,
      thresholdBoost: 0.003,
      maxLogicalQubitsBonus: 12
    }
  },
  {
    id: 'zero_depth_compiler',
    index: 25,
    tier: 'frontier',
    layer: 'thermo_symbiosis',
    namePl: '20. Kompilator Holograficzny Bramki Natychmiastowej (Zero-Depth)',
    nameEn: '20. Zero-Depth Holographic Measurement-Based Compiler',
    equation: 'U_target ≡ P_Pauli · M_cluster(|G_resource⟩) w czasie O(1)',
    mechanismPl: 'Zamienia dowolny głęboki obwód w jednoczesny pomiar na uprzednio przygotowanym stanie klastrowym 3D, ograniczając czas ekspozycji na dekoherencję do pojedynczego kroku.',
    mechanismEn: 'Compiles arbitrary deep circuits into O(1)-depth measurement-based cluster operations.',
    requirementsPl: 'Stan klastrowy Raussendorfa–Briegela 3D + dekoder feed-forward o opóźnieniu < 1 ns.',
    requirementsEn: '3D Raussendorf-Briegel cluster state with sub-nanosecond Pauli frame feed-forward.',
    dependencies: ['qldpc_hypergraph', 'cryo_sfq_neuromorphic'],
    effects: {
      t1Mult: 2.2,
      t2Mult: 2.8,
      errorReduction: 0.52,
      heatLoadDeltaUw: 12,
      coolingPowerBonusUw: 0,
      decoderThroughputGhz: 4.5,
      thresholdBoost: 0.007,
      maxLogicalQubitsBonus: 64
    }
  }
]);

export const QUANTUM_ARCHITECTURE_PRESETS = Object.freeze([
  {
    id: 'baseline_15mk',
    namePl: 'Startowy Kriostat 15 mK (2 Filary)',
    nameEn: 'Baseline 15 mK Cryostat (2 Pillars)',
    tempMk: 18,
    noiseLevel: 0.12,
    techIds: ['cryo_cmos_15mk', 'surface_code_mwpm']
  },
  {
    id: 'core_pillars_5',
    namePl: 'Pełne 5 Filarów Kwantowych',
    nameEn: 'All 5 Core Quantum Pillars',
    tempMk: 14,
    noiseLevel: 0.08,
    techIds: ['mzm_topological', 'cryo_cmos_15mk', 'surface_code_mwpm', 'qkd_bell_photonic', 'qram_ion_trap']
  },
  {
    id: 'hard_master_25',
    namePl: 'Hard Master Architekt (25/25 Osobliwość)',
    nameEn: 'Hard Master Architect (All 25/25)',
    tempMk: 4.2,
    noiseLevel: 0.03,
    techIds: QUANTUM_TECHNOLOGIES.map((t) => t.id)
  }
]);

function computeQuantumChecksum(state) {
  const payload = JSON.stringify({
    v: 1,
    activeTechIds: [...(state.activeTechIds || [])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    tempMk: state.tempMk,
    activePresetId: state.activePresetId,
    numQubits: state.numQubits,
    codeDistance: state.codeDistance
  });
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

class QuantumComputerController {
  constructor() {
    this.statevector = new QuantumStatevector(2);
    this.surfaceCode = new SurfaceCodePatch(3);
    this.listeners = new Set();

    this.state = {
      tempMk: 15,
      noiseLevel: 0.06,
      activeTechIds: ['mzm_topological', 'cryo_cmos_15mk', 'surface_code_mwpm', 'qkd_bell_photonic', 'qram_ion_trap', 'bio_phoneme_coupler', 'macro_bell_tether'],
      activePresetId: 'bell',
      numQubits: 2,
      circuitGates: [],
      codeDistance: 3,
      lastMeasurement: null,
      lastShots: [],
      symbiosis: {
        furModulation: true,
        bellTether3D: true,
        collapseAudio: true,
        grantXp: true
      },
      architectHistory: []
    };

    this.furSim = {
      active: false,
      running: false,
      regime: 'bell_entanglement',
      rabiFreqHz: 0.75,
      simTime: 0,
      collapsed: false,
      collapseOutcome: null,
      collapsePulse: 0,
      autoRecohere: true,
      recohereTimer: 0,
      recohereDelaySec: 2.2,
      coherenceFactor: 0.96,
      sweepNoise: 0.04,
      chshS: 2.715
    };

    this._cachedHw = null;
    this._hwDirty = true;
    this._telemetry3DCache = {
      bloch0: { x: 0, y: 0, z: 1, purity: 1, p0: 1, p1: 0, phaseRad: 0 },
      bloch1: { x: 0, y: 0, z: 1, purity: 1, p0: 1, p1: 0, phaseRad: 0 },
      entanglement: 0,
      phaseRad: 0,
      phaseRad1: 0,
      superposition: 0,
      superposition0: 0,
      superposition1: 0,
      eigenBias0: 1,
      eigenBias1: 1,
      p0q0: 1,
      p1q0: 0,
      p0q1: 1,
      p1q1: 0,
      chshS: 2.0,
      coherenceFactor: 1.0,
      collapsePulse: 0,
      collapsed: false,
      collapseOutcome: null,
      furSimActive: false,
      furSimRunning: false,
      furSimRegime: 'bell_entanglement',
      rabiFreqHz: 0.75,
      healthStatus: 'COHERENT',
      recentCollapse: false,
      symbiosis: { ...this.state.symbiosis }
    };

    this.loadState();
    if (this.state.circuitGates.length === 0) {
      this.loadCircuitPreset(this.state.activePresetId || 'bell', { silent: true });
    } else {
      this.evaluateCircuit({ silent: true });
    }
    this._refresh3DTelemetryCache();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => {
      try {
        fn(snap);
      } catch {}
    });
  }

  loadState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(QUANTUM_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      if (Array.isArray(parsed.activeTechIds)) {
        const validIds = new Set(QUANTUM_TECHNOLOGIES.map((t) => t.id));
        this.state.activeTechIds = parsed.activeTechIds.filter((id) => validIds.has(id));
      }
      if (typeof parsed.tempMk === 'number') {
        this.state.tempMk = Math.max(4, Math.min(300, parsed.tempMk));
      }
      if (typeof parsed.noiseLevel === 'number') {
        this.state.noiseLevel = Math.max(0, Math.min(0.45, parsed.noiseLevel));
      }
      if (typeof parsed.numQubits === 'number') {
        this.state.numQubits = Math.max(1, Math.min(6, Math.round(parsed.numQubits)));
      }
      if (typeof parsed.codeDistance === 'number' && [3, 5, 7].includes(parsed.codeDistance)) {
        this.state.codeDistance = parsed.codeDistance;
        this.surfaceCode.setDistance(parsed.codeDistance);
      }
      if (Array.isArray(parsed.circuitGates)) {
        this.state.circuitGates = parsed.circuitGates.slice(0, 48);
      }
      if (parsed.activePresetId) {
        this.state.activePresetId = String(parsed.activePresetId);
      }
      if (parsed.symbiosis && typeof parsed.symbiosis === 'object') {
        this.state.symbiosis = { ...this.state.symbiosis, ...parsed.symbiosis };
      }
      if (Array.isArray(parsed.architectHistory)) {
        this.state.architectHistory = parsed.architectHistory.slice(-10);
      }
    } catch {}
  }

  saveState() {
    if (typeof localStorage === 'undefined') return;
    try {
      const payload = {
        ...this.state,
        checksum: computeQuantumChecksum(this.state)
      };
      localStorage.setItem(QUANTUM_STORAGE_KEY, JSON.stringify(payload));
    } catch {}
  }

  /**
   * Oblicza fizykę QPU na podstawie aktywnych technologii (5 + 20) i kriogeniki.
   */
  computeHardwareTelemetry() {
    const activeSet = new Set(this.state.activeTechIds);
    const activeTechs = QUANTUM_TECHNOLOGIES.filter((t) => activeSet.has(t.id));

    let t1Mult = 1;
    let t2Mult = 1;
    let errorKeep = 1;
    let heatLoadUw = 45 + this.state.numQubits * 4.5;
    let coolingCapacityUw = 320;
    let decoderGhz = 0.3;
    let thresholdBase = 0.008;
    let logicalQubits = 2;

    for (const tech of activeTechs) {
      const e = tech.effects;
      // Umiarkowane nieliniowe skalowanie bez eksplozji wartości
      t1Mult *= 1 + (e.t1Mult - 1) * 0.42;
      t2Mult *= 1 + (e.t2Mult - 1) * 0.42;
      errorKeep *= Math.max(0.25, 1 - e.errorReduction * 0.52);
      heatLoadUw += e.heatLoadDeltaUw;
      coolingCapacityUw += e.coolingPowerBonusUw;
      decoderGhz += e.decoderThroughputGhz;
      thresholdBase += e.thresholdBoost;
      logicalQubits += e.maxLogicalQubitsBonus;
    }

    // Wpływ temperatury na czas koherencji (chyba że aktywne nadprzewodnictwo pokojowe Higgsa-Grafenu)
    const hasRoomTempHiggs = activeSet.has('room_higgs_graphene');
    const effTemp = hasRoomTempHiggs ? Math.min(this.state.tempMk, 16) : this.state.tempMk;
    const thermalPenalty = Math.max(0.08, Math.min(1.5, 15 / Math.max(4, effTemp)));

    const baseT1Us = 95;
    const baseT2Us = 72;
    const t1Us = parseFloat((baseT1Us * t1Mult * thermalPenalty).toFixed(1));
    const t2Us = parseFloat((baseT2Us * t2Mult * thermalPenalty).toFixed(1));

    const noiseFactor = 1 + this.state.noiseLevel * 5.2;
    const physical2QError = Math.max(0.00004, Math.min(0.25, 0.018 * errorKeep * noiseFactor / Math.sqrt(thermalPenalty)));
    const fidelity2Q = parseFloat(((1 - physical2QError) * 100).toFixed(4));
    const fidelity1Q = parseFloat(((1 - physical2QError * 0.14) * 100).toFixed(4));

    const d = this.state.codeDistance;
    const ratio = physical2QError / Math.max(0.005, thresholdBase);
    const logicalErrorRate = Math.max(1e-12, Math.min(0.49, 0.03 * Math.pow(ratio, (d + 1) / 2)));

    const coolingMarginUw = parseFloat((coolingCapacityUw - Math.max(5, heatLoadUw)).toFixed(1));
    let healthStatus = 'COHERENT';
    if (coolingMarginUw < 0 || physical2QError > thresholdBase * 1.45) {
      healthStatus = 'DECOHERING';
    } else if (this.state.tempMk > 45 && !hasRoomTempHiggs) {
      healthStatus = 'THERMAL_DRIFT';
    }

    const activePillars = activeTechs.filter((t) => t.tier === 'pillar').length;
    const activeFrontiers = activeTechs.filter((t) => t.tier === 'frontier').length;

    const result = {
      t1Us,
      t2Us,
      fidelity1Q,
      fidelity2Q,
      physical2QError,
      thresholdBase: parseFloat(thresholdBase.toFixed(4)),
      logicalErrorRate,
      heatLoadUw: parseFloat(Math.max(5, heatLoadUw).toFixed(1)),
      coolingCapacityUw: parseFloat(coolingCapacityUw.toFixed(1)),
      coolingMarginUw,
      decoderGhz: parseFloat(decoderGhz.toFixed(2)),
      logicalQubits,
      activeCount: activeTechs.length,
      totalCount: QUANTUM_TECHNOLOGIES.length,
      activePillars,
      activeFrontiers,
      healthStatus
    };
    this._cachedHw = result;
    this._hwDirty = false;
    return result;
  }

  _getHwCached() {
    if (this._hwDirty || !this._cachedHw) {
      return this.computeHardwareTelemetry();
    }
    return this._cachedHw;
  }

  evaluateCircuit({ applyNoise = true, silent = false } = {}) {
    this._hwDirty = true;
    this.statevector.setNumQubits(this.state.numQubits);
    const hw = this.computeHardwareTelemetry();

    for (const gateOp of this.state.circuitGates) {
      this.statevector.applyGate(gateOp);
      if (applyNoise && (this.state.noiseLevel > 0 || hw.healthStatus !== 'COHERENT')) {
        const sigma = Math.min(0.28, hw.physical2QError * 2.2);
        const gamma = Math.min(0.15, hw.physical2QError * 0.9);
        this.statevector.applyDecoherenceStep(sigma, gamma);
      }
    }
    this.state.lastMeasurement = null;
    if (this.furSim) {
      this.furSim.collapsed = false;
      this.furSim.collapseOutcome = null;
      this.furSim.recohereTimer = 0;
    }
    this._refresh3DTelemetryCache();
    if (!silent) {
      this.saveState();
      this.notify();
    }
    return this.getSnapshot();
  }

  loadCircuitPreset(presetId, { silent = false } = {}) {
    const preset = QUANTUM_PRESET_CIRCUITS.find((p) => p.id === presetId) || QUANTUM_PRESET_CIRCUITS[0];
    this.state.activePresetId = preset.id;
    this.state.numQubits = preset.numQubits;
    this.state.circuitGates = preset.gates.map((g, i) => ({
      ...g,
      id: `g_${Date.now()}_${i}`
    }));
    this.state.lastShots = [];
    return this.evaluateCircuit({ silent });
  }

  setNumQubits(n) {
    const next = Math.max(1, Math.min(6, Math.round(Number(n) || 2)));
    this.state.numQubits = next;
    this.state.circuitGates = this.state.circuitGates.filter(
      (g) => (g.target ?? 0) < next && (g.control === undefined || g.control < next) && (g.control2 === undefined || g.control2 < next)
    );
    return this.evaluateCircuit();
  }

  addGate(op) {
    if (!op || !op.gate) return this.getSnapshot();
    const gateOp = {
      id: `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      gate: String(op.gate).toUpperCase(),
      target: Math.max(0, Math.min(this.state.numQubits - 1, Number(op.target) || 0))
    };
    if (op.control !== undefined) {
      gateOp.control = Math.max(0, Math.min(this.state.numQubits - 1, Number(op.control) || 0));
    }
    if (op.control2 !== undefined) {
      gateOp.control2 = Math.max(0, Math.min(this.state.numQubits - 1, Number(op.control2) || 0));
    }
    if (op.theta !== undefined) {
      gateOp.theta = Number(op.theta);
    }
    this.state.circuitGates.push(gateOp);
    if (this.state.circuitGates.length > 48) {
      this.state.circuitGates.shift();
    }
    return this.evaluateCircuit();
  }

  removeGate(index) {
    if (index >= 0 && index < this.state.circuitGates.length) {
      this.state.circuitGates.splice(index, 1);
      return this.evaluateCircuit();
    }
    return this.getSnapshot();
  }

  clearCircuit() {
    this.state.circuitGates = [];
    this.state.lastShots = [];
    return this.evaluateCircuit();
  }

  measureOnce() {
    const res = this.statevector.measureAll(Math.random, true);
    this.state.lastMeasurement = {
      ...res,
      timestamp: Date.now()
    };
    this.notify();
    return res;
  }

  sampleShots(shots = 1024) {
    const snapBefore = this.statevector.clone();
    const res = snapBefore.sampleShots(shots);
    this.state.lastShots = res.slice(0, 12);
    this.notify();
    return res;
  }

  toggleTechnology(techId) {
    const exists = QUANTUM_TECHNOLOGIES.some((t) => t.id === techId);
    if (!exists) return false;
    const idx = this.state.activeTechIds.indexOf(techId);
    if (idx >= 0) {
      this.state.activeTechIds.splice(idx, 1);
    } else {
      this.state.activeTechIds.push(techId);
    }
    this.evaluateCircuit();
    return idx < 0;
  }

  activateAllTechnologies() {
    this.state.activeTechIds = QUANTUM_TECHNOLOGIES.map((t) => t.id);
    this.state.tempMk = 4.2;
    this.state.noiseLevel = 0.02;
    return this.evaluateCircuit();
  }

  applyArchitecturePreset(presetId) {
    const p = QUANTUM_ARCHITECTURE_PRESETS.find((x) => x.id === presetId);
    if (!p) return this.getSnapshot();
    this.state.activeTechIds = [...p.techIds];
    this.state.tempMk = p.tempMk;
    this.state.noiseLevel = p.noiseLevel;
    return this.evaluateCircuit();
  }

  setCryoParams({ tempMk, noiseLevel } = {}) {
    if (typeof tempMk === 'number' && !Number.isNaN(tempMk)) {
      this.state.tempMk = Math.max(4, Math.min(300, parseFloat(tempMk.toFixed(1))));
    }
    if (typeof noiseLevel === 'number' && !Number.isNaN(noiseLevel)) {
      this.state.noiseLevel = Math.max(0, Math.min(0.45, parseFloat(noiseLevel.toFixed(3))));
    }
    return this.evaluateCircuit();
  }

  setCodeDistance(d) {
    this.surfaceCode.setDistance(d);
    this.state.codeDistance = this.surfaceCode.distance;
    this._hwDirty = true;
    this._refresh3DTelemetryCache();
    this.saveState();
    this.notify();
    return this.getSnapshot();
  }

  injectSurfaceError(row, col, pauli = 'X') {
    this.surfaceCode.injectError(row, col, pauli);
    this.notify();
  }

  injectThermalBurst() {
    const hw = this.computeHardwareTelemetry();
    const rate = Math.max(0.05, Math.min(0.28, hw.physical2QError * 4 + 0.05));
    const injected = this.surfaceCode.injectStochasticNoise(rate);
    this.notify();
    return injected;
  }

  runSurfaceDecoder() {
    const res = this.surfaceCode.runMwpmDecoder();
    this.notify();
    return res;
  }

  resetSurfacePatch() {
    this.surfaceCode.reset();
    this.notify();
  }

  setSymbiosis(patch = {}) {
    this.state.symbiosis = {
      ...this.state.symbiosis,
      ...patch
    };
    this.saveState();
    this.notify();
    return this.state.symbiosis;
  }

  /**
   * Generuje deterministyczną specyfikację architekta QPU (fallback offline lub tryb Demo)
   * oraz próbuje połączenia z serwerowym Gemini (gemini-4-hydrogen), gdy odblokowane.
   */
  async synthesizeArchitectureBlueprint(userGoal, { allowGemini = false, lang = 'pl' } = {}) {
    const cleanGoal = String(userGoal || '').trim() || (lang === 'en' ? 'Design a fault-tolerant 1000-logical-qubit QPU' : 'Zaprojektuj odporny na błędy procesor QPU 1000 kubitów logicznych');
    const hw = this.computeHardwareTelemetry();
    const activeNames = QUANTUM_TECHNOLOGIES
      .filter((t) => this.state.activeTechIds.includes(t.id))
      .map((t) => (lang === 'en' ? t.nameEn : t.namePl));

    let text = null;
    let source = 'offline-architect';

    if (allowGemini && typeof fetch !== 'undefined') {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeout = controller ? setTimeout(() => controller.abort(), 9000) : null;
      try {
        const sysPrompt = lang === 'en'
          ? `You are the Hard Master Quantum Hardware Architect for Ekotone QPU. Active telemetry: T_mix=${this.state.tempMk}mK, T2=${hw.t2Us}us, 2Q_Fidelity=${hw.fidelity2Q}%, p_L=${hw.logicalErrorRate.toExponential(2)}, coolingMargin=${hw.coolingMarginUw}uW, decoder=${hw.decoderGhz}GHz. Active technologies (${activeNames.length}/25): ${activeNames.slice(0, 10).join('; ')}. Provide a crisp, deeply technical 4-part architectural blueprint.`
          : `Jesteś Architektem Sprzętu Kwantowego poziomu Hard Master w laboratorium Ekotone QPU. Aktywna telemetria: T_mix=${this.state.tempMk} mK, T2=${hw.t2Us} μs, wierność 2Q=${hw.fidelity2Q}%, błąd logiczny p_L=${hw.logicalErrorRate.toExponential(2)}, zapas chłodzenia=${hw.coolingMarginUw} μW, dekoder=${hw.decoderGhz} GHz. Aktywne technologie (${activeNames.length}/25): ${activeNames.slice(0, 12).join('; ')}. Zaproponuj zwięzły, wysoce inżynierski projekt architektury w 4 punktach po polsku.`;
        const res = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller ? controller.signal : undefined,
          body: JSON.stringify({
            message: cleanGoal,
            systemInstruction: sysPrompt
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.text) {
            text = String(data.text).trim();
            source = 'gemini-4-hydrogen';
          }
        }
      } catch {} finally {
        if (timeout) clearTimeout(timeout);
      }
    }

    if (!text) {
      const topFrontiers = QUANTUM_TECHNOLOGIES
        .filter((t) => t.tier === 'frontier' && this.state.activeTechIds.includes(t.id))
        .slice(0, 4)
        .map((t) => (lang === 'en' ? t.nameEn : t.namePl));
      const bottleneck = hw.coolingMarginUw < 40
        ? (lang === 'en' ? 'Thermal dissipation at 15 mK mixing stage (enable Landauer-Zero or Maxwell Demon Cooler).' : 'Budżet cieplny na stopniu mieszającym 15 mK (włącz Logikę Landauer-Zero lub Demona Maxwella).')
        : hw.decoderGhz < 2.0
          ? (lang === 'en' ? 'Syndrome decoder throughput bottleneck (enable Cryo-SFQ Neuromorphic Decoder).' : 'Przepustowość dekodera syndromów QEC (aktywuj Dekoder Neuromorficzny Krio-SFQ).')
          : (lang === 'en' ? 'Balanced cryogenic-topological operating regime.' : 'Zbalansowany reżim kriogeniczno-topologiczny bez wąskich gardeł.');

      if (lang === 'en') {
        text = [
          `Blueprint Target: ${cleanGoal}`,
          `1. QPU Topology & Substrate: ${hw.logicalQubits} logical qubits driven at ${this.state.tempMk} mK (T2 = ${hw.t2Us} μs, 2Q Fidelity = ${hw.fidelity2Q}%).`,
          `2. Active Frontier Stack (${hw.activeFrontiers}/20): ${topFrontiers.length ? topFrontiers.join(' | ') : 'Core 5 pillars active — activate Frontier layers for sub-1e-9 logical error rates.'}`,
          `3. Cryogenic & QEC Balance: Net cooling margin ${hw.coolingMarginUw} μW, logical error p_L = ${hw.logicalErrorRate.toExponential(2)} at d = ${this.state.codeDistance}.`,
          `4. Critical Architect Note: ${bottleneck}`
        ].join('\n');
      } else {
        text = [
          `Cel Architektoniczny: ${cleanGoal}`,
          `1. Topologia i Podłoże QPU: ${hw.logicalQubits} kubitów logicznych pracujących przy ${this.state.tempMk} mK (T2 = ${hw.t2Us} μs, wierność bramek 2Q = ${hw.fidelity2Q}%).`,
          `2. Aktywny Stos Technologii Przyszłości (${hw.activeFrontiers}/20): ${topFrontiers.length ? topFrontiers.join(' · ') : 'Aktywne filary bazowe — włącz warstwy przyszłości dla p_L < 10⁻⁹.'}`,
          `3. Bilans Kriogeniczny i Korekcja Błędów: Zapas chłodzenia ${hw.coolingMarginUw} μW, stopa błędu logicznego p_L = ${hw.logicalErrorRate.toExponential(2)} przy dystansie d = ${this.state.codeDistance}, dekoder ${hw.decoderGhz} GHz.`,
          `4. Diagnoza Architekta Hard Master: ${bottleneck}`
        ].join('\n');
      }
    }

    const entry = {
      id: `arch_${Date.now()}`,
      goal: cleanGoal,
      source,
      text,
      timestamp: Date.now()
    };
    this.state.architectHistory = [entry, ...(this.state.architectHistory || [])].slice(0, 8);
    this.saveState();
    this.notify();
    return entry;
  }

  // =========================================================================
  // CIĄGŁA SYMULACJA SUPERPOZYCJI I SPLĄTANIA FUTRA 3D (Zero-GC Hot Loop)
  // =========================================================================
  isFurSimulationActive() {
    return Boolean(this.furSim.active);
  }

  startFurSimulation({ regime = null, rabiFreqHz = null, autoRecohere = null } = {}) {
    if (regime && FUR_SIM_REGIMES.some((r) => r.id === regime)) {
      this.furSim.regime = regime;
    }
    if (typeof rabiFreqHz === 'number' && Number.isFinite(rabiFreqHz)) {
      this.furSim.rabiFreqHz = Math.max(0.15, Math.min(3.0, rabiFreqHz));
    }
    if (typeof autoRecohere === 'boolean') {
      this.furSim.autoRecohere = autoRecohere;
    }
    this.furSim.active = true;
    this.furSim.running = true;
    this.furSim.collapsed = false;
    this.furSim.collapseOutcome = null;
    this.furSim.collapsePulse = 0;
    this.furSim.recohereTimer = 0;
    this.furSim.simTime = 0;

    // Upewnij się, że efekty 3D i most Bella są aktywne
    this.state.symbiosis = {
      ...this.state.symbiosis,
      furModulation: true,
      bellTether3D: true
    };
    this._hwDirty = true;
    this._applyRegimeBaseState(this.furSim.regime);
    this.stepFurSimulation(0.016);
    this.saveState();
    this.notify();
    return this.getFurSimSnapshot();
  }

  stopFurSimulation() {
    this.furSim.active = false;
    this.furSim.running = false;
    this.furSim.collapsed = false;
    this.furSim.collapseOutcome = null;
    this.furSim.collapsePulse = 0;
    this.furSim.recohereTimer = 0;
    this._refresh3DTelemetryCache();
    this.notify();
    return this.getFurSimSnapshot();
  }

  setFurSimRunning(running) {
    this.furSim.running = Boolean(running);
    this._refresh3DTelemetryCache();
    this.notify();
    return this.getFurSimSnapshot();
  }

  setFurSimRegime(regime) {
    if (!FUR_SIM_REGIMES.some((r) => r.id === regime)) {
      return this.getFurSimSnapshot();
    }
    this.furSim.regime = regime;
    this.furSim.collapsed = false;
    this.furSim.collapseOutcome = null;
    this.furSim.collapsePulse = 0;
    this.furSim.recohereTimer = 0;
    this._applyRegimeBaseState(regime);
    this.stepFurSimulation(0.008);
    this.notify();
    return this.getFurSimSnapshot();
  }

  setFurSimParams({ rabiFreqHz, autoRecohere } = {}) {
    if (typeof rabiFreqHz === 'number' && Number.isFinite(rabiFreqHz)) {
      this.furSim.rabiFreqHz = Math.max(0.15, Math.min(3.0, parseFloat(rabiFreqHz.toFixed(2))));
    }
    if (typeof autoRecohere === 'boolean') {
      this.furSim.autoRecohere = autoRecohere;
    }
    this._refresh3DTelemetryCache();
    this.notify();
    return this.getFurSimSnapshot();
  }

  _applyRegimeBaseState(regime) {
    if (regime === 'ghz_wave') {
      this.state.activePresetId = 'ghz';
      this.state.numQubits = 4;
      this.state.circuitGates = [
        { id: 'sim_h0', gate: 'H', target: 0 },
        { id: 'sim_cx01', gate: 'CNOT', control: 0, target: 1 },
        { id: 'sim_cx12', gate: 'CNOT', control: 1, target: 2 },
        { id: 'sim_cx23', gate: 'CNOT', control: 2, target: 3 }
      ];
      this.statevector.setNumQubits(4);
      this.statevector.re[0] = Math.SQRT1_2;
      this.statevector.re[15] = Math.SQRT1_2;
    } else if (regime === 'rabi_superposition') {
      this.state.activePresetId = 'rabi';
      this.state.numQubits = 2;
      this.state.circuitGates = [
        { id: 'sim_ry0', gate: 'RY', target: 0, theta: Math.PI / 2 },
        { id: 'sim_ry1', gate: 'RY', target: 1, theta: Math.PI / 2 }
      ];
      this.statevector.setNumQubits(2);
      this.statevector.re[0] = 0.5;
      this.statevector.re[1] = 0.5;
      this.statevector.re[2] = 0.5;
      this.statevector.re[3] = 0.5;
    } else {
      // bell_entanglement lub decoherence_sweep
      this.state.activePresetId = 'bell';
      this.state.numQubits = 2;
      this.state.circuitGates = [
        { id: 'sim_h0', gate: 'H', target: 0 },
        { id: 'sim_cx01', gate: 'CNOT', control: 0, target: 1 }
      ];
      this.statevector.setNumQubits(2);
      this.statevector.re[0] = Math.SQRT1_2;
      this.statevector.re[3] = Math.SQRT1_2;
    }
    this._hwDirty = true;
  }

  _computeCoherenceFactor(hw, effectiveNoise) {
    const t2Factor = Math.min(1.0, Math.max(0.28, hw.t2Us / 180));
    const noiseFactor = Math.max(0.18, 1.0 - effectiveNoise * 2.15);
    const thermalPenalty = hw.healthStatus === 'DECOHERING' ? 0.62 : hw.healthStatus === 'THERMAL_DRIFT' ? 0.84 : 1.0;
    return Math.max(0.15, Math.min(1.0, t2Factor * noiseFactor * thermalPenalty));
  }

  /**
   * Krok czasowy ciągłej ewolucji kwantowej futra (wywoływany w pętli animate(), Zero-GC).
   */
  stepFurSimulation(dt = 0.016) {
    const sim = this.furSim;
    if (!sim.active) return this._telemetry3DCache;

    const safeDt = Math.max(0, Math.min(0.05, Number(dt) || 0.016));
    if (sim.collapsePulse > 0.0005) {
      sim.collapsePulse = Math.max(0, sim.collapsePulse - safeDt * 1.15);
    } else {
      sim.collapsePulse = 0;
    }

    const hw = this._getHwCached();

    if (sim.collapsed) {
      if (sim.running && sim.autoRecohere) {
        sim.recohereTimer += safeDt;
        if (sim.recohereTimer >= sim.recohereDelaySec) {
          sim.collapsed = false;
          sim.collapseOutcome = null;
          sim.recohereTimer = 0;
          sim.collapsePulse = 0.35;
          this._applyRegimeBaseState(sim.regime);
        }
      }
      this._refresh3DTelemetryCache();
      return this._telemetry3DCache;
    }

    if (!sim.running) {
      this._refresh3DTelemetryCache();
      return this._telemetry3DCache;
    }

    sim.simTime += safeDt;
    const t = sim.simTime;
    const omega = 2 * Math.PI * sim.rabiFreqHz;

    let effectiveNoise = this.state.noiseLevel;
    if (sim.regime === 'decoherence_sweep') {
      effectiveNoise = 0.02 + 0.34 * (0.5 - 0.5 * Math.cos(omega * t * 0.28));
      sim.sweepNoise = effectiveNoise;
    }
    const coh = this._computeCoherenceFactor(hw, effectiveNoise);
    sim.coherenceFactor = coh;

    const sv = this.statevector;
    if (sim.regime === 'ghz_wave') {
      if (sv.numQubits !== 4) sv.setNumQubits(4);
      sv.re.fill(0);
      sv.im.fill(0);
      const alpha = Math.PI * 0.25 + 0.24 * Math.sin(omega * t * 0.36);
      const phi = omega * t * 1.25;
      const cA = Math.cos(alpha);
      const sA = Math.sin(alpha);
      sv.re[0] = cA;
      sv.re[15] = sA * Math.cos(phi);
      sv.im[15] = sA * Math.sin(phi);
    } else if (sim.regime === 'rabi_superposition') {
      if (sv.numQubits !== 2) sv.setNumQubits(2);
      const th0 = omega * t * 0.72;
      const th1 = omega * t * 0.72 + Math.PI * 0.58;
      const ph0 = omega * t * 0.95;
      const ph1 = -omega * t * 0.95;

      const c0 = Math.cos(th0 * 0.5);
      const s0 = Math.sin(th0 * 0.5);
      const c1 = Math.cos(th1 * 0.5);
      const s1 = Math.sin(th1 * 0.5);
      const e0r = Math.cos(ph0);
      const e0i = Math.sin(ph0);
      const e1r = Math.cos(ph1);
      const e1i = Math.sin(ph1);

      // |q0 q1> = (c0|0> + s0 e^{i ph0}|1>) x (c1|0> + s1 e^{i ph1}|1>)
      sv.re[0] = c0 * c1;
      sv.im[0] = 0;
      sv.re[1] = c0 * s1 * e1r;
      sv.im[1] = c0 * s1 * e1i;
      sv.re[2] = s0 * c1 * e0r;
      sv.im[2] = s0 * c1 * e0i;
      sv.re[3] = s0 * s1 * (e0r * e1r - e0i * e1i);
      sv.im[3] = s0 * s1 * (e0r * e1i + e0i * e1r);
    } else {
      // bell_entanglement lub decoherence_sweep
      if (sv.numQubits !== 2) sv.setNumQubits(2);
      sv.re.fill(0);
      sv.im.fill(0);
      const alpha = Math.PI * 0.25 + 0.14 * Math.sin(omega * t * 0.3);
      const phaseJitter = (1 - coh) * 0.55 * Math.sin(t * 23.0);
      const phi = omega * t * 1.1 + phaseJitter;
      // W silnej dekoherencji stan częściowo przecieka do |01>/|10>, obniżając entropię splątania
      const leak = sim.regime === 'decoherence_sweep' ? Math.max(0, 1 - coh) * 0.38 : 0;
      const keep = Math.sqrt(Math.max(0.2, 1 - leak));
      const cA = Math.cos(alpha) * keep;
      const sA = Math.sin(alpha) * keep;
      const mAmp = Math.sqrt(leak * 0.5);
      sv.re[0] = cA;
      sv.re[1] = mAmp;
      sv.re[2] = mAmp;
      sv.re[3] = sA * Math.cos(phi);
      sv.im[3] = sA * Math.sin(phi);
    }

    this._refresh3DTelemetryCache();
    return this._telemetry3DCache;
  }

  /**
   * Pomiar rzutowy stanu futra (z HUD lub kliknięciem Ekotone / Puffika w 3D).
   */
  triggerFurCollapse({ source = 'hud', rng = Math.random } = {}) {
    const entBefore = this.statevector.getEntanglementEntropy(0);
    const res = this.statevector.measureAll(rng, true);
    this.state.lastMeasurement = {
      ...res,
      timestamp: Date.now(),
      source
    };
    this.furSim.collapsed = true;
    this.furSim.collapseOutcome = res.bitstring;
    this.furSim.collapsePulse = 1.0;
    this.furSim.recohereTimer = 0;
    this._refresh3DTelemetryCache();
    this.notify();
    return {
      ...res,
      source,
      entanglementBefore: entBefore
    };
  }

  _refresh3DTelemetryCache() {
    const hw = this._getHwCached();
    const b0 = this.statevector.getBlochVector(0);
    const b1 = this.statevector.numQubits > 1 ? this.statevector.getBlochVector(1) : b0;
    const entropy = this.statevector.getEntanglementEntropy(0);
    const sim = this.furSim;

    // Amplituda superpozycji: sqrt(4 * p0 * p1) = 1 w 50/50, 0 w czystym |0> lub |1>
    const rawSup0 = Math.sqrt(Math.max(0, 4 * b0.p0 * b0.p1));
    const rawSup1 = Math.sqrt(Math.max(0, 4 * b1.p0 * b1.p1));
    const coh = sim.active ? sim.coherenceFactor : this._computeCoherenceFactor(hw, this.state.noiseLevel);
    // Parametr nierówności Bella CHSH (Horodecki: S = V * 2 * sqrt(1 + E^2))
    const chsh = sim.collapsed
      ? 0.0
      : parseFloat((coh * 2.0 * Math.sqrt(1.0 + entropy * entropy)).toFixed(3));
    sim.chshS = chsh;

    const recentCollapse = Boolean(
      (this.state.lastMeasurement && Date.now() - this.state.lastMeasurement.timestamp < 1400) ||
      sim.collapsePulse > 0.08
    );

    const out = this._telemetry3DCache;
    out.bloch0 = b0;
    out.bloch1 = b1;
    out.entanglement = entropy;
    out.phaseRad = sim.active ? (sim.simTime * 2 * Math.PI * sim.rabiFreqHz * 0.55 + b0.phaseRad) : b0.phaseRad;
    out.phaseRad1 = sim.active ? (sim.simTime * 2 * Math.PI * sim.rabiFreqHz * 0.55 + b1.phaseRad) : b1.phaseRad;
    out.superposition = parseFloat(rawSup0.toFixed(3));
    out.superposition0 = parseFloat(rawSup0.toFixed(3));
    out.superposition1 = parseFloat(rawSup1.toFixed(3));
    out.eigenBias0 = parseFloat((b0.p0 - b0.p1).toFixed(3)); // +1=|0> cyan, -1=|1> amber
    out.eigenBias1 = parseFloat((b1.p0 - b1.p1).toFixed(3));
    out.p0q0 = b0.p0;
    out.p1q0 = b0.p1;
    out.p0q1 = b1.p0;
    out.p1q1 = b1.p1;
    out.chshS = chsh;
    out.coherenceFactor = parseFloat(coh.toFixed(3));
    out.collapsePulse = parseFloat(sim.collapsePulse.toFixed(3));
    out.collapsed = Boolean(sim.collapsed);
    out.collapseOutcome = sim.collapseOutcome;
    out.furSimActive = Boolean(sim.active);
    out.furSimRunning = Boolean(sim.running);
    out.furSimRegime = sim.regime;
    out.rabiFreqHz = sim.rabiFreqHz;
    out.healthStatus =
      sim.active && sim.regime === 'decoherence_sweep' && coh < 0.62
        ? 'DECOHERING'
        : hw.healthStatus;
    out.recentCollapse = recentCollapse;
    out.symbiosis = this.state.symbiosis;
    return out;
  }

  get3DTelemetry() {
    return this._refresh3DTelemetryCache();
  }

  getFurSimSnapshot() {
    const hw = this._getHwCached();
    const tel = this._refresh3DTelemetryCache();
    return {
      active: this.furSim.active,
      running: this.furSim.running,
      regime: this.furSim.regime,
      rabiFreqHz: this.furSim.rabiFreqHz,
      autoRecohere: this.furSim.autoRecohere,
      collapsed: tel.collapsed,
      collapseOutcome: tel.collapseOutcome,
      collapsePulse: tel.collapsePulse,
      entanglement: tel.entanglement,
      superposition0: tel.superposition0,
      superposition1: tel.superposition1,
      p0q0: tel.p0q0,
      p1q0: tel.p1q0,
      p0q1: tel.p0q1,
      p1q1: tel.p1q1,
      eigenBias0: tel.eigenBias0,
      eigenBias1: tel.eigenBias1,
      chshS: tel.chshS,
      coherenceFactor: tel.coherenceFactor,
      phaseRad: tel.phaseRad,
      healthStatus: tel.healthStatus,
      t2Us: hw.t2Us,
      tempMk: this.state.tempMk,
      noiseLevel: this.furSim.regime === 'decoherence_sweep' ? this.furSim.sweepNoise : this.state.noiseLevel
    };
  }

  getSnapshot() {
    const hw = this.computeHardwareTelemetry();
    const probs = Array.from(this.statevector.getProbabilities());
    const blochVectors = [];
    for (let q = 0; q < this.state.numQubits; q++) {
      blochVectors.push(this.statevector.getBlochVector(q));
    }
    const syndromes = this.surfaceCode.getSyndromes();
    const logical = this.surfaceCode.hasLogicalError();

    return {
      tempMk: this.state.tempMk,
      noiseLevel: this.state.noiseLevel,
      numQubits: this.state.numQubits,
      activePresetId: this.state.activePresetId,
      circuitGates: [...this.state.circuitGates],
      probabilities: probs,
      blochVectors,
      entanglementEntropy: this.statevector.getEntanglementEntropy(0),
      lastMeasurement: this.state.lastMeasurement,
      lastShots: [...(this.state.lastShots || [])],
      activeTechIds: [...this.state.activeTechIds],
      hardware: hw,
      furSimulation: this.getFurSimSnapshot(),
      surfaceCode: {
        distance: this.surfaceCode.distance,
        xErrors: Array.from(this.surfaceCode.xErrors),
        zErrors: Array.from(this.surfaceCode.zErrors),
        syndromes,
        logical,
        totalCorrected: this.surfaceCode.totalCorrected,
        logicalFailures: this.surfaceCode.logicalFailures,
        lastDecoderLog: [...this.surfaceCode.lastDecoderLog]
      },
      symbiosis: { ...this.state.symbiosis },
      architectHistory: [...(this.state.architectHistory || [])],
      checksum: computeQuantumChecksum(this.state)
    };
  }
}

export const quantumController = new QuantumComputerController();
