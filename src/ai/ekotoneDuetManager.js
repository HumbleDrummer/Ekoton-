// EkotoneDuetManager — Koordynator Dialogów i Wymiany Myśli w Duecie 3D (Ekotone & Puffik)
// Reżyseruje naprzemienne kwestie, synchronizuje spojrzenia (gaze), viseme pyszczków i ruchy akrobatyczne.

import { getLang } from '../config/i18n.js';
import { ekotoneVoiceModule } from './ekotoneVoiceModule.js';
import { publicReleasePolicy } from '../config/publicReleasePolicy.js';

const BUILTIN_DUETS = [
  {
    id: 'duet_gravity',
    pl: {
      ekotone: 'Puffik, jak czujesz dzisiaj grawitację w naszej przestrzeni?',
      puffik: 'Puf-puf! Lekko jak dmuchawiec! Zaraz zrobimy podwójne salto!'
    },
    en: {
      ekotone: 'Puffik, how does gravity feel in our space today?',
      puffik: 'Poof-poof! Weightless as dandelion fluff! Double flip coming up!'
    }
  },
  {
    id: 'duet_fur_light',
    pl: {
      ekotone: 'Zobacz, jak światło rozświetla końcówki twojego futerka.',
      puffik: 'Twoje też lśni kwantowo! Jesteśmy idealnym duetem 3D!'
    },
    en: {
      ekotone: 'Look how the light catches the soft tips of your fur.',
      puffik: 'Yours glows quantum bright too! We make the perfect 3D duo!'
    }
  },
  {
    id: 'duet_learning',
    pl: {
      ekotone: 'Czuję, że z każdą rozmową rozumiemy ten świat odrobinę głębiej.',
      puffik: 'Puf! A każde pogłaskanie dodaje nam skrzydeł i radości!'
    },
    en: {
      ekotone: 'I feel each conversation helps us understand this world deeper.',
      puffik: 'Poof! And every gentle pet gives us joy and courage!'
    }
  },
  {
    id: 'duet_acrobatics',
    pl: {
      ekotone: 'Gotowy na piruet wokół osi gwiazd?',
      puffik: 'Zawsze gotowy! Trzy, dwa, jeden... puf!'
    },
    en: {
      ekotone: 'Ready for a pirouette around the stellar axis?',
      puffik: 'Always ready! Three, two, one... poof!'
    }
  }
];

export class EkotoneDuetManager {
  /** @param {{ miniCompanion?: any; blobCreature?: any }} [options] */
  constructor(options = {}) {
    /** @type {any} */
    this.miniCompanion = options.miniCompanion || null;
    /** @type {any} */
    this.blobCreature = options.blobCreature || null;
    this.isPlaying = false;
    this.lastDuetTime = 0;
  }

  /** @param {{ miniCompanion?: any; blobCreature?: any }} refs */
  setReferences({ miniCompanion, blobCreature }) {
    if (miniCompanion) this.miniCompanion = miniCompanion;
    if (blobCreature) this.blobCreature = blobCreature;
  }

  canPlayDuet() {
    if (this.isPlaying) return false;
    if (!this.miniCompanion || !this.miniCompanion.isVisible()) return false;
    return true;
  }

  /** @param {string | { ekotone?: string; puffik?: string } | null} [customPrompt] */
  async triggerDuet(customPrompt = null) {
    if (!this.canPlayDuet()) return false;
    this.isPlaying = true;
    this.lastDuetTime = Date.now();

    const isEn = getLang() === 'en';

    // 1. Spojrzenie ku sobie
    if (this.miniCompanion && this.blobCreature) {
      this.miniCompanion.setGazeTarget?.(this.blobCreature.root.position);
    }

    // 2. Wybór kwestii dialogowych
    let lines = null;

    if (customPrompt && typeof customPrompt === 'object' && customPrompt.ekotone) {
      lines = {
        ekotone: String(customPrompt.ekotone),
        puffik: String(customPrompt.puffik || (isEn ? 'Poof-poof! Count me in!' : 'Puf-puf! Też tak czuję i skaczę z radości!'))
      };
    } else if (!publicReleasePolicy.isPublicLockActive() && typeof fetch !== 'undefined' && typeof customPrompt === 'string' && customPrompt.trim()) {
      try {
        const res = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `Wygeneruj króciutki dialog (2 zdania) między Ekotone i małym Puffikiem na temat: "${customPrompt}". Zwróć JSON: {"ekotone": "...", "puffik": "..."}`,
            systemInstruction: 'Odpowiedz w czystym JSON z dwoma polami: ekotone i puffik. Krótkie, urocze zdania bez emoji.'
          })
        });
        if (res.ok) {
          const data = await res.json();
          const clean = data?.text ? JSON.parse(data.text.replace(/```json|```/g, '').trim()) : null;
          if (clean?.ekotone && clean?.puffik) {
            lines = { ekotone: clean.ekotone, puffik: clean.puffik };
          }
        }
      } catch {}
    }

    if (!lines) {
      if (typeof customPrompt === 'string' && customPrompt.trim().length > 2) {
        const cleanTopic = customPrompt.trim().slice(0, 120);
        lines = isEn
          ? {
              ekotone: cleanTopic,
              puffik: 'Poof-poof! That resonates right through our 3D fur!'
            }
          : {
              ekotone: cleanTopic,
              puffik: 'Puf-puf! Słyszałem każdy formant — to brzmi wspaniale!'
            };
      } else {
        const pair = BUILTIN_DUETS[Math.floor(Math.random() * BUILTIN_DUETS.length)];
        lines = isEn ? pair.en : pair.pl;
      }
    }

    // 3. Ekotone wypowiada swoją kwestię
    await new Promise((resolve) => {
      ekotoneVoiceModule.speak(lines.ekotone, {
        onComplete: () => resolve(undefined)
      });
      // Fallback timeout na wypadek braku zdarzenia onComplete z Web Speech API
      setTimeout(() => resolve(undefined), Math.max(2500, lines.ekotone.length * 90));
    });

    // Krótka pauza dramatyczna i reakcja ruchowa Puffika
    if (this.miniCompanion) {
      this.miniCompanion.triggerSummonHop ? this.miniCompanion.triggerSummonHop() : this.miniCompanion.triggerBoop();
    }
    await new Promise((r) => setTimeout(r, 450));

    // 4. Puffik odpowiada swoją kwestią
    await new Promise((resolve) => {
      if (this.miniCompanion && this.miniCompanion.speak) {
        this.miniCompanion.speak(lines.puffik, {
          onComplete: () => resolve(undefined)
        });
      } else {
        ekotoneVoiceModule.speak(lines.puffik, {
          pitch: 1.75, // Wyższy ton pod małego Puffika
          rate: 1.25,
          onComplete: () => resolve(undefined)
        });
      }
      setTimeout(() => resolve(undefined), Math.max(2200, lines.puffik.length * 85));
    });

    // Nagroda XP za duet i postęp misji duetu
    ekotoneVoiceModule.recordInteraction('duet');
    this.isPlaying = false;
    return true;
  }
}

export const ekotoneDuetManager = new EkotoneDuetManager();
