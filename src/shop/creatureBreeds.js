// Hub Ras i Wersji Stworzenia ("Kotony")
// Zbiera wszystkie wersje Mochi-Puffa w jeden spójny system z podrasowaną optyką i fizyką

export const CREATURE_BREEDS = [
  {
    id: 'sakura',
    name: 'Sakura Mochi (Klasyczny)',
    shortDesc: 'Aksamitny bio-plusz o pastelowo-różowym ubarwieniu i ciepłym spojrzeniu.',
    quote: 'Mmm, pachnę kwitnącą wiśnią i miękkim obłokiem!',
    badge: 'Klasyk',
    iconEmoji: '🌸',
    gradient: 'from-pink-400 via-rose-300 to-amber-200',
    keyColor: '#fff7ed',
    rootColor: '#3d1c31',
    tipColor: '#ffd7eb',
    roughness: 0.28,
    melanin: 0.12,
    plasmaMode: false,
    hairstyle: 0,
    voicePitch: 1.28
  },
  {
    id: 'cyber_neon',
    name: 'Cyber-Neon 2077',
    shortDesc: 'Elektryczny fiolet z turkusowym podświetleniem włókien i sportową fryzurą.',
    quote: 'Systemy cybernetyczne online. Gotowy do eksploracji sieci!',
    badge: 'Cyberpunk',
    iconEmoji: '⚡',
    gradient: 'from-fuchsia-600 via-purple-600 to-cyan-400',
    keyColor: '#38bdf8',
    rootColor: '#1e0836',
    tipColor: '#00ffff',
    roughness: 0.16,
    melanin: 0.05,
    plasmaMode: true,
    hairstyle: 1, // Mohawk / Punk
    voicePitch: 1.18
  },
  {
    id: 'void_cosmic',
    name: 'Void Multiverse (Próżniowy)',
    shortDesc: 'Pochłaniająca światło czerń z hipnotyzującą złotą i błękitną poświatą mgławic.',
    quote: 'Pochłaniam światło gwiazd i zaginam czasoprzestrzeń...',
    badge: 'Multiwersum',
    iconEmoji: '🌌',
    gradient: 'from-slate-900 via-indigo-950 to-blue-900',
    keyColor: '#93c5fd',
    rootColor: '#05020c',
    tipColor: '#60a5fa',
    roughness: 0.12,
    melanin: 0.88,
    plasmaMode: true,
    hairstyle: 3, // Puffy Afro
    voicePitch: 1.12
  },
  {
    id: 'solar_gold',
    name: 'Solar-Gold (Złota Plazma)',
    shortDesc: 'Królewska platynowo-złota powłoka plazmatyczna o potężnej energii wewnętrznej.',
    quote: 'Mój blask rozświetla nawet najciemniejsze zakątki galaktyki!',
    badge: 'Legenda',
    iconEmoji: '👑',
    gradient: 'from-amber-300 via-yellow-400 to-amber-600',
    keyColor: '#fef08a',
    rootColor: '#382200',
    tipColor: '#fffbeb',
    roughness: 0.20,
    melanin: 0.25,
    plasmaMode: true,
    hairstyle: 2, // Lion Mane
    voicePitch: 1.32
  },
  {
    id: 'matcha_zen',
    name: 'Matcha Zen (Bio-Natura)',
    shortDesc: 'Szmaragdowo-leśne aksamitne futerko przynoszące spokój i głęboki relaks.',
    quote: 'Oddychaj głęboko. Wycisz umysł w harmonii z naturą.',
    badge: 'Zen',
    iconEmoji: '🍃',
    gradient: 'from-emerald-400 via-teal-500 to-green-700',
    keyColor: '#dcfce7',
    rootColor: '#0f291e',
    tipColor: '#86efac',
    roughness: 0.35,
    melanin: 0.40,
    plasmaMode: false,
    hairstyle: 0,
    voicePitch: 1.22
  },
  {
    id: 'aurora_sky',
    name: 'Aurora Borealis (Polarny)',
    shortDesc: 'Mieniąca się fala światła polarnych zorzy w spektrum błękitu i fioletu.',
    quote: 'Tańczę jak zorza polarna na krawędzi ziemskiej atmosfery!',
    badge: 'Mistyczny',
    iconEmoji: '❄️',
    gradient: 'from-cyan-400 via-teal-400 to-indigo-600',
    keyColor: '#a5f3fc',
    rootColor: '#0c1a30',
    tipColor: '#c4b5fd',
    roughness: 0.15,
    melanin: 0.08,
    plasmaMode: true,
    hairstyle: 4, // Wild Spikes
    voicePitch: 1.30
  }
];

/** @param {string} id */
export function getBreedById(id) {
  return CREATURE_BREEDS.find(b => b.id === id) || CREATURE_BREEDS[0];
}

/**
 * @param {string} breedId
 * @param {{ creature?: any; furSystem?: any; voiceEngine?: any; onNotification?: (msg: string) => void }} context
 */
export function applyBreed(breedId, { creature, furSystem, voiceEngine, onNotification }) {
  const breed = getBreedById(breedId);
  if (!breed) return null;

  // 1. Zastosuj shadery futra i kolory
  if (furSystem && furSystem.sharedUniforms) {
    const u = furSystem.sharedUniforms;
    if (u.uRoughness) u.uRoughness.value = breed.roughness;
    if (u.uMelanin) u.uMelanin.value = breed.melanin;
    if (furSystem.setPlasmaMode) furSystem.setPlasmaMode(breed.plasmaMode);
    if (furSystem.setHairstyle) furSystem.setHairstyle(breed.hairstyle);
  }

  // 2. Podrasuj kolor podskórny
  if (creature && creature.skinMaterial) {
    creature.skinMaterial.color.set(breed.rootColor);
  }

  // 3. Wypowiedz kwestie rasowa
  if (voiceEngine && voiceEngine.speak) {
    voiceEngine.speak(breed.quote);
  }

  if (onNotification) {
    onNotification(`✨ Aktywowano rasę: ${breed.name}`);
  }

  return breed;
}
