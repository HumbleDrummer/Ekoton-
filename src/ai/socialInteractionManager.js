// @ts-nocheck -- TODO: migrate to strict checkJs
// Menedżer Interakcji Społecznych i Rozmów w Spoczynku (Ekotone ↔ Puffik)
// =========================================================================

import { voiceEngine } from './voiceEngine.js';
import { localModelBridge } from './localModelBridge.js';
import { puffikSpeechEvolution } from './puffikSpeechEvolution.js';
import { puffikSpeechMemory } from './puffikSpeechMemory.js';

const SOCIAL_PREFS_KEY = 'ekotone_social_manager_v1';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

const DIALOGUE_SCRIPTS = {
  greeting: [
    [
      { speaker: 'puffik', text: 'Hej Ekotone! Iskierki między naszymi futerkami znowu tańczą!' },
      { speaker: 'ekotone', text: 'Czuję Twój rezonans, Puffiku. Razem pilnujemy przestrzeni Twórcy.' },
      { speaker: 'puffik', text: 'Zawsze! Spójrz tylko jak pięknie mieni się dziś światło na szybie.' }
    ],
    [
      { speaker: 'ekotone', text: 'Witaj mały przyjacielu. Jak Twoje uszka reagują na kosmiczny wiatr?' },
      { speaker: 'puffik', text: 'Kręcą się jak małe radary! Może zrobimy zaraz mały piruet?' }
    ]
  ],
  far: [
    [
      { speaker: 'puffik', text: 'Hooop! Jestem tu po drugiej stronie! Nie chowaj się za klawiaturą!' },
      { speaker: 'ekotone', text: 'Widzę Cię wyraźnie w polu głębi, Puffiku. Podleć bliżej, gdy zechcesz.' },
      { speaker: 'puffik', text: 'Już drepczę! Ale każdy z nas ma własną orbitę, prawda?' }
    ],
    [
      { speaker: 'ekotone', text: 'Cicho w studiu... Puffiku, czy dalej badasz krawędź naszej sceny?' },
      { speaker: 'puffik', text: 'Tak! Zbieram echo dla naszego łańcucha fonetycznego!' }
    ]
  ],
  handGuided: [
    [
      { speaker: 'puffik', text: 'Widzisz, Ekotone?! Ręka Twórcy prowadzi mnie dokładnie tam, gdzie wskaże!' },
      { speaker: 'ekotone', text: 'Piękna trajektoria. Twój cień i krok są lekkie jak piórko.' },
      { speaker: 'puffik', text: 'Lubię to! Zrobię obrót wdzięczności dla naszego Przewodnika.' }
    ]
  ],
  petCare: [
    [
      { speaker: 'puffik', text: 'Mmm, mruczysz tak ciepło, że aż moje końcówki uszu lśnią miętą!' },
      { speaker: 'ekotone', text: 'To czysta empatia w naszym rdzeniu. Zaraz i Tobie przypadnie głaskanie.' }
    ]
  ],
  sleepyWhisper: [
    [
      { speaker: 'puffik', text: 'Psst... Ekotone odpoczywa. Pilnuję jego spokojnego snu i cieni na podłodze.' },
      { speaker: 'ekotone', text: 'Mmm... słyszę Cię przez sen, mały strażniku. Dobrej nocy.' }
    ],
    [
      { speaker: 'ekotone', text: 'Śpij spokojnie, Puffiku. Przechowam nasz dialog w zaszyfrowanym archiwum.' },
      { speaker: 'puffik', text: 'Chrrr... śnię o błękitnych kryształach...' }
    ]
  ],
  idleAmbient: [
    [
      { speaker: 'ekotone', text: 'Cisza dobrze wpływa na kalibrację priorytetów i naszych krawędzi 4D.' },
      { speaker: 'puffik', text: 'Zgoda! Sprawdziłem już wszystkie zakamarki — zero duplikatów w przestrzeni!' },
      { speaker: 'ekotone', text: 'Świetna robota, Puffiku. Jesteśmy gotowi na kolejne polecenie Twórcy.' }
    ],
    [
      { speaker: 'puffik', text: 'Ciekawe, o czym następnym porozmawia z nami Twórca...' },
      { speaker: 'ekotone', text: 'Bez względu na temat, pamięć semantyczna oraz kryptografia Znak są zsynchronizowane.' },
      { speaker: 'puffik', text: 'A ja na wszelki wypadek wygładzę sobie futerko!' }
    ]
  ]
};

export class SocialInteractionManager {
  constructor() {
    this.enabled = true;
    this.autoVoiceChatter = false; // Opcjonalne krótkie audio towarzysza przy kwestiach w spoczynku
    this.idleThresholdSec = 6.5;
    this.cooldownBetweenChatsSec = 11.5;

    this.idleTimerSec = 0;
    this.cooldownSec = 2.0;
    this.activeConversation = null; // { id, topic, turns: [], turnIndex, turnElapsedSec, turnDurationSec }
    this.turnQueueIndex = 0;
    this.lastZone = 'social';
    this.scriptCursor = 0;
    this.totalConversations = 0;

    this.ekotoneState = {
      isSleeping: false,
      isPetted: false,
      isSpeaking: false,
      joy: 0.85,
      scale: 1.0,
      worldPos: { x: 0, y: 0, z: 0 },
      screenX: 720,
      screenY: 420
    };

    this.puffikState = {
      visible: true,
      isSleeping: false,
      isPetted: false,
      isGrabbed: false,
      isHandGuided: false,
      isSpeaking: false,
      formationMode: 'free',
      worldPos: { x: 2.55, y: -0.52, z: 0.55 },
      screenX: 980,
      screenY: 500
    };

    this.distance3D = 2.65;
    this.normalizedDistance = 2.65;
    this.proximityZone = 'social'; // 'greeting' | 'social' | 'far' | 'collision_guard'
    this.socialMood = 'Spokojna Koegzystencja';

    this.callbacks = {
      onPuffikViseme: null,
      onPuffikGaze: null,
      onPuffikReaction: null,
      onNotification: null
    };

    this.layerEl = null;
    this.bubbleEkotoneEl = null;
    this.bubblePuffikEl = null;
    this.mounted = false;
    this.listeners = new Set();

    this.loadPrefs();
  }

  loadPrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(SOCIAL_PREFS_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.enabled === 'boolean') this.enabled = parsed.enabled;
      if (typeof parsed.autoVoiceChatter === 'boolean') this.autoVoiceChatter = parsed.autoVoiceChatter;
    } catch {}
  }

  savePrefs() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(SOCIAL_PREFS_KEY, JSON.stringify({
        enabled: this.enabled,
        autoVoiceChatter: this.autoVoiceChatter
      }));
    } catch {}
  }

  init(options = {}) {
    this.callbacks.onPuffikViseme = typeof options.onPuffikViseme === 'function' ? options.onPuffikViseme : null;
    this.callbacks.onPuffikGaze = typeof options.onPuffikGaze === 'function' ? options.onPuffikGaze : null;
    this.callbacks.onPuffikReaction = typeof options.onPuffikReaction === 'function' ? options.onPuffikReaction : null;
    this.callbacks.onNotification = typeof options.onNotification === 'function' ? options.onNotification : null;

    if (typeof document === 'undefined' || !document.body || this.mounted) return;

    const existing = document.getElementById('ekotone-social-bubbles-layer');
    if (existing) existing.remove();

    const layer = document.createElement('div');
    layer.id = 'ekotone-social-bubbles-layer';
    layer.className = 'social-bubbles-layer';
    layer.setAttribute('aria-live', 'polite');
    layer.innerHTML = `
      <article class="social-speech-bubble speaker-ekotone" id="social-bubble-ekotone" aria-hidden="true">
        <span class="social-bubble-author font-mono">EKOTONE</span>
        <p class="social-bubble-text"></p>
      </article>
      <article class="social-speech-bubble speaker-puffik" id="social-bubble-puffik" aria-hidden="true">
        <span class="social-bubble-author font-mono">PUFFIK</span>
        <p class="social-bubble-text"></p>
      </article>
    `;
    document.body.appendChild(layer);

    this.layerEl = layer;
    this.bubbleEkotoneEl = layer.querySelector('#social-bubble-ekotone');
    this.bubblePuffikEl = layer.querySelector('#social-bubble-puffik');
    this.mounted = true;
  }

  setEnabled(next) {
    this.enabled = Boolean(next);
    if (!this.enabled) {
      this.activeConversation = null;
      this.hideAllBubbles();
    }
    this.savePrefs();
    this.notify();
    return this.enabled;
  }

  setAutoVoiceChatter(next) {
    this.autoVoiceChatter = Boolean(next);
    this.savePrefs();
    this.notify();
    return this.autoVoiceChatter;
  }

  markUserActivity(reason = 'interaction') {
    this.idleTimerSec = 0;
    if (reason === 'user_chat' && this.activeConversation) {
      // Gdy użytkownik zaczyna rozmawiać, stwory grzecznie kończą swoją pogawędkę w tle
      this.activeConversation = null;
      this.hideAllBubbles();
      if (this.callbacks.onPuffikViseme) this.callbacks.onPuffikViseme(0, false);
    }
  }

  notifyStateEvent(eventType, details = {}) {
    if (!this.enabled || !this.puffikState.visible) return;
    if (eventType === 'hand_steer_complete' && !this.activeConversation) {
      this.startConversation('handGuided');
    } else if (eventType === 'pet_affection' && details.petDuration > 2.2 && !this.activeConversation) {
      this.startConversation('petCare');
    }
  }

  resolveTopic() {
    if (this.ekotoneState.isSleeping || this.puffikState.isSleeping) return 'sleepyWhisper';
    if (this.puffikState.isHandGuided || this.puffikState.formationMode === 'hand_guide') return 'handGuided';
    if (this.ekotoneState.isPetted && !this.puffikState.isPetted) return 'petCare';
    if (this.proximityZone === 'greeting') return 'greeting';
    if (this.proximityZone === 'far') return 'far';
    return 'idleAmbient';
  }

  startConversation(forcedTopic = null) {
    if (!this.puffikState.visible) return null;
    if (this.ekotoneState.isSpeaking) return null;

    const topic = forcedTopic && DIALOGUE_SCRIPTS[forcedTopic] ? forcedTopic : this.resolveTopic();
    const pool = DIALOGUE_SCRIPTS[topic] || DIALOGUE_SCRIPTS.idleAmbient;
    const script = pool[this.scriptCursor % pool.length];
    this.scriptCursor += 1;
    this.totalConversations += 1;

    // Dostosuj kwestie Puffika do jego aktualnego etapu ewolucji mowy (Etap I–V) oraz pamięci słownika
    const turns = script.map((t) => {
      if (t.speaker === 'puffik') {
        const evolved = puffikSpeechEvolution.pickLineForTopic(topic);
        return { speaker: 'puffik', text: puffikSpeechMemory.enrichPuffikUtterance(evolved, topic) };
      }
      return { ...t };
    });

    const convId = `conv_${Date.now()}_${this.totalConversations}`;
    this.activeConversation = {
      id: convId,
      topic,
      turns,
      turnIndex: 0,
      turnElapsedSec: 0,
      turnDurationSec: 3.4,
      spokenTurnIdx: -1,
      aiGenerated: false
    };

    this.idleTimerSec = 0;
    this.cooldownSec = this.cooldownBetweenChatsSec;
    if (this.callbacks.onPuffikReaction) {
      this.callbacks.onPuffikReaction(topic === 'sleepyWhisper' ? 'playful_nudge' : 'mutual_greeting');
    }
    this.speakCurrentTurn();
    this.notify();

    // Gdy podłączony darmowy model lokalny, poproś go w tle o świeżą kwestię na kolejną turę rozmowy
    if (localModelBridge.isReady() && localModelBridge.driveIdleConversations) {
      localModelBridge.generateCompanionBanter({
        topic,
        ekotoneJoy: this.ekotoneState.joy,
        puffikDist: this.distance3D
      }).then((aiTurns) => {
        if (!aiTurns || aiTurns.length < 2) return;
        if (!this.activeConversation || this.activeConversation.id !== convId) return;
        const conv = this.activeConversation;
        const nextIdx = conv.turnIndex + 1;
        if (nextIdx < conv.turns.length && aiTurns[1]) {
          conv.turns[nextIdx] = aiTurns[1];
        } else if (aiTurns[1]) {
          conv.turns.push(aiTurns[1]);
        }
        conv.aiGenerated = true;
        this.notify();
      }).catch(() => {});
    }

    return this.activeConversation;
  }

  triggerConversationNow(forcedTopic = null) {
    this.enabled = true;
    this.savePrefs();
    return this.startConversation(forcedTopic);
  }

  speakCurrentTurn() {
    const conv = this.activeConversation;
    if (!conv || conv.turnIndex >= conv.turns.length) return;
    const turn = conv.turns[conv.turnIndex];
    if (conv.spokenTurnIdx === conv.turnIndex) return;
    conv.spokenTurnIdx = conv.turnIndex;

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const isPuffik = turn.speaker === 'puffik';
    const sx = isPuffik ? this.puffikState.screenX : this.ekotoneState.screenX;
    const pan = clamp(((sx / Math.max(1, vw)) - 0.5) * 1.4, -0.85, 0.85);

    if (isPuffik) {
      if (this.callbacks.onPuffikGaze) {
        this.callbacks.onPuffikGaze(this.ekotoneState.worldPos);
      }
      if (this.autoVoiceChatter && voiceEngine?.speakCompanion) {
        voiceEngine.speakCompanion(turn.text, {
          panOverride: pan,
          onViseme: (openness, speaking) => {
            if (this.callbacks.onPuffikViseme) this.callbacks.onPuffikViseme(openness, speaking);
          }
        });
      } else {
        puffikSpeechEvolution.recordExperience('dialogue', { utterance: turn.text });
        if (this.callbacks.onPuffikViseme) {
          this.callbacks.onPuffikViseme(0.55, true);
        }
      }
    } else {
      if (this.callbacks.onPuffikViseme) {
        this.callbacks.onPuffikViseme(0.0, false);
      }
      if (this.autoVoiceChatter && voiceEngine?.triggerSpatialVoiceShift) {
        voiceEngine.triggerSpatialVoiceShift({
          panOverride: pan,
          sourceLabel: 'Ekotone (Rozmowa w Spoczynku)',
          triggerKind: 'focus'
        });
      }
    }
    this.syncBubblesVisual();
  }

  hideAllBubbles() {
    if (this.bubbleEkotoneEl) {
      this.bubbleEkotoneEl.classList.remove('is-visible');
      this.bubbleEkotoneEl.setAttribute('aria-hidden', 'true');
    }
    if (this.bubblePuffikEl) {
      this.bubblePuffikEl.classList.remove('is-visible');
      this.bubblePuffikEl.setAttribute('aria-hidden', 'true');
    }
  }

  syncBubblesVisual() {
    if (!this.mounted) return;
    const conv = this.activeConversation;
    if (!conv || !this.enabled || !this.puffikState.visible) {
      this.hideAllBubbles();
      return;
    }

    const turn = conv.turns[conv.turnIndex];
    if (!turn) {
      this.hideAllBubbles();
      return;
    }

    const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 900;

    const placeBubble = (el, active, text, screenX, screenY) => {
      if (!el) return;
      if (!active) {
        el.classList.remove('is-visible');
        el.setAttribute('aria-hidden', 'true');
        return;
      }
      const pEl = el.querySelector('.social-bubble-text');
      if (pEl && pEl.textContent !== text) {
        pEl.textContent = text;
      }
      const bx = clamp(Number(screenX) || vw * 0.5, 130, vw - 130);
      const by = clamp((Number(screenY) || vh * 0.4) - 42, 76, vh - 120);
      el.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.classList.add('is-visible');
      el.setAttribute('aria-hidden', 'false');
    };

    placeBubble(
      this.bubbleEkotoneEl,
      turn.speaker === 'ekotone',
      turn.text,
      this.ekotoneState.screenX,
      this.ekotoneState.screenY
    );
    placeBubble(
      this.bubblePuffikEl,
      turn.speaker === 'puffik',
      turn.text,
      this.puffikState.screenX,
      this.puffikState.screenY
    );
  }

  update(dt = 0.016, context = {}) {
    const safeDt = clamp(Number(dt) || 0.016, 0.001, 0.05);

    if (context.ekotone) Object.assign(this.ekotoneState, context.ekotone);
    if (context.puffik) Object.assign(this.puffikState, context.puffik);

    const ex = Number(this.ekotoneState.worldPos?.x || 0);
    const ey = Number(this.ekotoneState.worldPos?.y || 0);
    const ez = Number(this.ekotoneState.worldPos?.z || 0);
    const px = Number(this.puffikState.worldPos?.x || 0);
    const py = Number(this.puffikState.worldPos?.y || 0);
    const pz = Number(this.puffikState.worldPos?.z || 0);

    const dist = Math.hypot(px - ex, py - ey, pz - ez);
    const scale = Math.max(0.15, Number(this.ekotoneState.scale) || 1.0);
    const normDist = dist / scale;

    this.distance3D = Number(dist.toFixed(2));
    this.normalizedDistance = Number(normDist.toFixed(2));

    let nextZone = 'social';
    if (!this.puffikState.visible) {
      nextZone = 'away';
    } else if (normDist < 2.38) {
      nextZone = 'collision_guard';
    } else if (normDist <= 3.1) {
      nextZone = 'greeting';
    } else if (normDist >= 3.85) {
      nextZone = 'far';
    }
    this.proximityZone = nextZone;

    // Reakcja przy pierwszym wejściu w strefę bliskiego powitania lub przy wybudzaniu z drzemki
    if (nextZone === 'greeting' && this.lastZone !== 'greeting' && !this.puffikState.isSleeping) {
      if (this.callbacks.onPuffikReaction) {
        this.callbacks.onPuffikReaction('mutual_greeting');
      }
    } else if (this.ekotoneState.isSleeping && !this.puffikState.isSleeping && Math.random() < 0.004) {
      if (this.callbacks.onPuffikReaction) {
        this.callbacks.onPuffikReaction('playful_nudge');
      }
    }
    this.lastZone = nextZone;

    // Opis nastroju społecznego
    if (!this.puffikState.visible) {
      this.socialMood = 'Puffik poza sceną';
    } else if (this.activeConversation) {
      const spk = this.activeConversation.turns[this.activeConversation.turnIndex]?.speaker === 'puffik' ? 'Puffik' : 'Ekotone';
      this.socialMood = `Rozmowa w spoczynku · ${spk}`;
    } else if (this.puffikState.isGrabbed) {
      this.socialMood = 'Przesuwany dłonią 3D';
    } else if (this.puffikState.isHandGuided || this.puffikState.formationMode === 'hand_guide') {
      this.socialMood = 'Podąża za dłonią';
    } else if (this.ekotoneState.isSleeping && this.puffikState.isSleeping) {
      this.socialMood = 'Wspólna drzemka';
    } else if (this.ekotoneState.isSleeping || this.puffikState.isSleeping) {
      this.socialMood = 'Czuwanie przy śnie';
    } else if (nextZone === 'greeting') {
      this.socialMood = 'Iskrzące powitanie';
    } else if (nextZone === 'far') {
      this.socialMood = 'Niezależna eksploracja';
    } else {
      this.socialMood = 'Swobodne towarzystwo';
    }

    // Aktualizacja aktywnej rozmowy
    if (this.activeConversation) {
      const conv = this.activeConversation;
      conv.turnElapsedSec += safeDt;

      const currentTurn = conv.turns[conv.turnIndex];
      if (currentTurn?.speaker === 'puffik' && !this.autoVoiceChatter && this.callbacks.onPuffikViseme) {
        const osc = 0.22 + 0.5 * Math.abs(Math.sin(conv.turnElapsedSec * 14.0));
        this.callbacks.onPuffikViseme(osc, true);
      }

      if (conv.turnElapsedSec >= conv.turnDurationSec) {
        conv.turnIndex += 1;
        conv.turnElapsedSec = 0;
        if (conv.turnIndex >= conv.turns.length) {
          this.activeConversation = null;
          this.hideAllBubbles();
          if (this.callbacks.onPuffikViseme) this.callbacks.onPuffikViseme(0, false);
          if (this.callbacks.onPuffikGaze) this.callbacks.onPuffikGaze(null);
          this.notify();
        } else {
          this.speakCurrentTurn();
          this.notify();
        }
      } else {
        this.syncBubblesVisual();
      }
      return;
    }

    // Jeśli użytkownik dotyka/przeciąga obiekty, zeruj bezczynność
    if (this.ekotoneState.isPetted || this.puffikState.isPetted || this.puffikState.isGrabbed || this.ekotoneState.isSpeaking) {
      this.idleTimerSec = 0;
    } else if (this.enabled && this.puffikState.visible) {
      this.cooldownSec = Math.max(0, this.cooldownSec - safeDt);
      this.idleTimerSec += safeDt;

      // Jeśli oboje twardo śpią, rozmawiaj znacznie rzadziej
      const threshold = (this.ekotoneState.isSleeping && this.puffikState.isSleeping)
        ? this.idleThresholdSec * 2.2
        : this.idleThresholdSec;

      if (this.idleTimerSec >= threshold && this.cooldownSec <= 0) {
        this.startConversation();
      }
    }
  }

  getSnapshot() {
    return {
      enabled: this.enabled,
      autoVoiceChatter: this.autoVoiceChatter,
      distance3D: this.distance3D,
      normalizedDistance: this.normalizedDistance,
      proximityZone: this.proximityZone,
      socialMood: this.socialMood,
      idleTimerSec: Number(this.idleTimerSec.toFixed(1)),
      totalConversations: this.totalConversations,
      isConversing: Boolean(this.activeConversation),
      activeSpeaker: this.activeConversation
        ? (this.activeConversation.turns[this.activeConversation.turnIndex]?.speaker || null)
        : null,
      activeLine: this.activeConversation
        ? (this.activeConversation.turns[this.activeConversation.turnIndex]?.text || '')
        : '',
      ekotone: { ...this.ekotoneState },
      puffik: { ...this.puffikState }
    };
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    const snap = this.getSnapshot();
    this.listeners.forEach(fn => {
      try { fn(snap); } catch {}
    });
  }

  dispose() {
    this.activeConversation = null;
    this.hideAllBubbles();
    if (this.layerEl) {
      this.layerEl.remove();
      this.layerEl = null;
    }
    this.mounted = false;
  }
}

export const socialInteractionManager = new SocialInteractionManager();
