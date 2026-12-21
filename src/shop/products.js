// Baza hybrydowego katalogu produktow: Akcesoria 3D, Produkty Fizyczne i Licencje Cyfrowe

export const PRODUCT_CATEGORIES = {
  ALL: 'all',
  CREATURE_3D: 'creature_3d',
  PHYSICAL: 'physical',
  DIGITAL: 'digital'
};

export const PRODUCTS = [
  // Kategoria: Akcesoria 3D dla stworzenia (z opcją natychmiastowej przymiarki w czasie rzeczywistym)
  {
    id: 'plasma_crown',
    sku: '3D-CROWN-GOLD',
    name: 'Złota Korona Plazmatyczna',
    category: PRODUCT_CATEGORIES.CREATURE_3D,
    priceGems: 250,
    shortDesc: 'Lewitująca, jarząca się korona z czystego złota plazmowego i gwiezdnego pyłu.',
    fullDesc: 'Mistyczne nakrycie głowy dla Mochi-Puffa. Emituje organiczną poświatę, pulsuje w rytm oddechu i stabilnie obraca się w trakcie salt i akrobacji.',
    is3DItem: true,
    accessorySlot: 'head',
    iconEmoji: '👑',
    gradient: 'from-amber-400 via-yellow-300 to-amber-600',
    warehouse: 'WH-DIGITAL',
    badge: 'Bestseller 3D',
    tags: ['3d', 'złoto', 'kosmos', 'akcesoria']
  },
  {
    id: 'star_amulet',
    sku: '3D-AMULET-COSMIC',
    name: 'Kosmiczny Amulet Kwantowy',
    category: PRODUCT_CATEGORIES.CREATURE_3D,
    priceGems: 180,
    shortDesc: 'Orbitalny szafirowy kryształ pochłaniający światło z mgławic.',
    fullDesc: 'Kompaktowy kryształ orbitujący wokół serca stworzenia. Wprowadza dodatkową subtelną falę cząsteczek przy kontakcie z gwiezdnym towarzyszem.',
    is3DItem: true,
    accessorySlot: 'chest',
    iconEmoji: '💎',
    gradient: 'from-cyan-400 via-blue-500 to-indigo-600',
    warehouse: 'WH-DIGITAL',
    badge: 'Magiczny',
    tags: ['3d', 'kryształ', 'światło']
  },
  {
    id: 'cyber_visor',
    sku: '3D-VISOR-CYBER',
    name: 'Holograficzny Cyber-Wizjer',
    category: PRODUCT_CATEGORIES.CREATURE_3D,
    priceGems: 210,
    shortDesc: 'Futurystyczne gogle neonowe z dynamicznym HUD analizującym universum.',
    fullDesc: 'Lekki neonowy wizjer ze zmiennym spektrum barw. Wyświetla telemetryczne wykresy nastroju i energii prosto przed oczami stworka.',
    is3DItem: true,
    accessorySlot: 'eyes',
    iconEmoji: '🥽',
    gradient: 'from-fuchsia-500 via-pink-500 to-purple-600',
    warehouse: 'WH-DIGITAL',
    badge: 'Cyberpunk',
    tags: ['3d', 'hud', 'neon']
  },
  {
    id: 'void_wings',
    sku: '3D-WINGS-VOID',
    name: 'Skrzydła Próżni Grawitacyjnej',
    category: PRODUCT_CATEGORIES.CREATURE_3D,
    priceGems: 320,
    shortDesc: 'Półprzezroczyste eteryczne skrzydła falujące w stanie nieważkości.',
    fullDesc: 'Eteryczne skrzydła z plazmy próżniowej, reagujące na pęd i kierunek skoków. Doskonale podkreślają salta i obroty 360 stopni.',
    is3DItem: true,
    accessorySlot: 'back',
    iconEmoji: '🪽',
    gradient: 'from-emerald-400 via-teal-500 to-blue-600',
    warehouse: 'WH-DIGITAL',
    badge: 'Legendarne',
    tags: ['3d', 'skrzydła', 'grawitacja']
  },

  // Kategoria: Kolekcja Studio Demo
  {
    id: 'mochi_plush',
    sku: 'PHYS-PLUSH-01',
    name: 'Model Kolekcjonerski Mochi-Puff',
    category: PRODUCT_CATEGORIES.PHYSICAL,
    priceGems: 500,
    shortDesc: 'Wirtualny koncept maskotki z miękkiego włókna CloudSoft.',
    fullDesc: 'Cyfrowa prezentacja wariantu kolekcjonerskiego stworzenia 3D.',
    is3DItem: false,
    iconEmoji: '🧸',
    gradient: 'from-pink-400 via-rose-400 to-amber-300',
    warehouse: 'WH-CENTRAL',
    badge: 'Demo Studio',
    weightKg: 0.45,
    tags: ['kolekcja', 'demo']
  },
  {
    id: 'glow_hoodie',
    sku: 'PHYS-HOODIE-NEON',
    name: 'Motyw Bio-Plazma Glow',
    category: PRODUCT_CATEGORIES.PHYSICAL,
    priceGems: 850,
    shortDesc: 'Wariant kolorystyczny z poświatą szmaragdowo-złotą.',
    fullDesc: 'Koncepcyjny motyw kolorystyczny inspirowany kosmicznym universum Mochi.',
    is3DItem: false,
    iconEmoji: '🧥',
    gradient: 'from-violet-500 via-indigo-600 to-blue-700',
    warehouse: 'WH-CENTRAL',
    badge: 'Premiera',
    weightKg: 0.85,
    tags: ['motyw', 'glow']
  },
  {
    id: 'nfc_collector_card',
    sku: 'PHYS-CARD-NFC',
    name: 'Karta Kolekcjonerska Demo',
    category: PRODUCT_CATEGORIES.PHYSICAL,
    priceGems: 140,
    shortDesc: 'Wirtualna karta kolekcjonerska odblokowująca warianty w trybie demo.',
    fullDesc: 'Koncept karty zbliżeniowej uruchamiającej stworzenie w przeglądarce z gwiezdnym ubarwieniem.',
    is3DItem: false,
    iconEmoji: '💳',
    gradient: 'from-slate-700 via-zinc-800 to-amber-500',
    warehouse: 'WH-EXPRESS',
    badge: 'Demo Smart',
    weightKg: 0.05,
    tags: ['karta', 'kolekcja']
  },

  // Kategoria: Moduły i Assety Cyfrowe
  {
    id: 'shader_pack_pro',
    sku: 'DIG-SHADERS-4K',
    name: 'Marschner Fur Shaders (Demo GLSL)',
    category: PRODUCT_CATEGORIES.DIGITAL,
    priceGems: 400,
    shortDesc: 'Zestaw shaderów WebGL2/Three.js z wielowarstwową symulacją futra.',
    fullDesc: 'Przykładowa kolekcja shaderów GLSL (podwójny stożek odbić Marschnera, anizotropia, fizyka cząsteczek Verlet).',
    is3DItem: false,
    iconEmoji: '💻',
    gradient: 'from-blue-600 via-indigo-700 to-purple-800',
    warehouse: 'WH-DIGITAL',
    badge: 'Open Demo',
    fileSizeMb: 48,
    tags: ['kod', 'shadery', 'threejs', 'glsl']
  },
  {
    id: 'ost_cosmic_drift',
    sku: 'DIG-OST-FLAC',
    name: 'Ścieżka Dźwiękowa "Cosmic Drift" (Demo)',
    category: PRODUCT_CATEGORIES.DIGITAL,
    priceGems: 100,
    shortDesc: 'Zestaw utworów ambient/chillwave stworzonych do trybu demo.',
    fullDesc: 'Syntezatory modularne i kosmiczne pogłosy dla sceny relaksacyjnej.',
    is3DItem: false,
    iconEmoji: '🎵',
    gradient: 'from-teal-500 via-emerald-600 to-cyan-700',
    warehouse: 'WH-DIGITAL',
    badge: 'Audio Demo',
    fileSizeMb: 420,
    tags: ['muzyka', 'audio']
  }
];

/** @param {string} id */
export function getProductById(id) {
  return PRODUCTS.find(p => p.id === id) || null;
}

/** @param {number | string} points */
export function formatPrice(points) {
  return `${Math.round(Number(points) || 0)} pkt demo`;
}
