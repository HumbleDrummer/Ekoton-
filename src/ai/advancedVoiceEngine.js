// Zaawansowany silnik mowy Ekotone (Advanced Voice Engine)
// Hybrydowy: Full-Duplex z detekcją głosu (VAD), Push-to-Talk, automatyczny barge-in i synchronizacja visemów

import { voiceEngine, COSMIC_VOICE_PROFILES } from './voiceEngine.js';
import { puffikSpeechEvolution } from './puffikSpeechEvolution.js';

export class AdvancedVoiceEngine {
  constructor() {
    this.isFullDuplexEnabled = false;
    this.isListening = false;
    /** @type {AudioContext | null} */
    this.audioContext = null;
    /** @type {AnalyserNode | null} */
    this.analyser = null;
    /** @type {MediaStream | null} */
    this.microphoneStream = null;
    /** @type {SpeechRecognitionInstance | null} */
    this.recognition = null;
    this.vadThreshold = 0.035; // Prog glosnosci ludzkiej mowy
    this.silenceTimeoutMs = 1600; // Dluzszy czas ciszy ulatwiajacy naturalny dlugi dialog
    this.lastSpeechTime = 0;
    /** @type {number | null} */
    this.vadAnimationId = null;
    /** @type {Set<(state: string) => void>} */
    this.listeners = new Set();
    this.interimTranscript = '';
    this.finalTranscript = '';
    this.isUserSpeakingNow = false;
    this.latestVolumeLevel = 0;
    /** @type {((text: string) => void) | null} */
    this.onUserInputCallback = null;
    /** @type {((payload: { isUserSpeaking: boolean; interim?: string; volumeLevel?: number }) => void) | null} */
    this.onVadActivityCallback = null;
    this.isSpeechRecognitionSupported = false;

    this.initSpeechRecognition();
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.isSpeechRecognitionSupported = true;
      try {
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = true;
        this.recognition.interimResults = true;
        this.recognition.lang = 'pl-PL';

        this.recognition.onstart = () => {
          this.isListening = true;
          this.notifyState('listening');
        };

        this.recognition.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              this.finalTranscript += ' ' + transcript;
              this.handleFinalSpeech(this.finalTranscript.trim());
              this.finalTranscript = '';
            } else {
              interim += transcript;
            }
          }
          this.interimTranscript = interim;

          // Barge-in: Jeśli użytkownik zaczął mówić w trakcie gdy Ekotone mówi, przerwij mowę stworka natychmiast!
          if (interim.trim().length > 1 && voiceEngine.isSpeaking) {
            voiceEngine.interrupt('Użytkownik przerwał mowę nową wypowiedzią (Barge-in)');
          }

          if (this.onVadActivityCallback) {
            this.onVadActivityCallback({
              isUserSpeaking: true,
              interim: this.interimTranscript
            });
          }
        };

        this.recognition.onerror = (event) => {
          if (event.error !== 'no-speech') {
            console.warn('[AdvancedVoiceEngine] Błąd rozpoznawania mowy:', event.error);
          }
        };

        this.recognition.onend = () => {
          this.isListening = false;
          // Automatyczne wznowienie w trybie Full-Duplex
          if (this.isFullDuplexEnabled) {
            try {
              this.recognition?.start();
            } catch {}
          } else {
            this.notifyState('idle');
          }
        };
      } catch (e) {
        console.warn('[AdvancedVoiceEngine] Nie udało się zainicjalizować SpeechRecognition:', e);
      }
    }
  }

  // Włączenie / wyłączenie trybu Full-Duplex (ciągły dialog)
  async toggleFullDuplex(forceState = null) {
    const targetState = forceState !== null ? Boolean(forceState) : !this.isFullDuplexEnabled;
    this.isFullDuplexEnabled = targetState;

    if (this.isFullDuplexEnabled) {
      await this.startMicrophoneVAD();
      if (this.recognition && !this.isListening) {
        try {
          this.recognition.start();
        } catch {}
      }
      this.notifyState('full_duplex_active');
    } else {
      this.stopMicrophoneVAD();
      if (this.recognition && this.isListening) {
        try {
          this.recognition.stop();
        } catch {}
      }
      this.notifyState('full_duplex_disabled');
    }

    return this.isFullDuplexEnabled;
  }

  // Inicjalizacja mikrofonu i analizatora pasma mowy (Voice Activity Detection - VAD)
  async startMicrophoneVAD() {
    try {
      if (!this.audioContext) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.audioContext = new AudioCtx();
      }
      if (this.audioContext.state === 'suspended') {
        await this.audioContext.resume();
      }

      if (!this.microphoneStream) {
        this.microphoneStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      }

      const source = this.audioContext.createMediaStreamSource(this.microphoneStream);
      this.analyser = this.audioContext.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.3;
      source.connect(this.analyser);

      const bufferLength = this.analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);

      const checkVAD = () => {
        if ((!this.isFullDuplexEnabled && !this.isListening) || !this.analyser) return;

        this.analyser.getByteFrequencyData(dataArray);

        // Skupienie na paśmie ludzkiej mowy (około 80Hz - 2500Hz)
        let sum = 0;
        let count = 0;
        for (let i = 2; i < Math.min(bufferLength, 45); i++) {
          sum += dataArray[i];
          count++;
        }
        const avg = count > 0 ? (sum / count) / 255.0 : 0;
        this.latestVolumeLevel = avg;

        if (avg > this.vadThreshold) {
          this.lastSpeechTime = performance.now();
          if (!this.isUserSpeakingNow) {
            this.isUserSpeakingNow = true;
            puffikSpeechEvolution.recordExperience('voice_mic');
            // Natychmiastowy barge-in w oparciu o czysty sygnał audio
            if (voiceEngine.isSpeaking) {
              voiceEngine.interrupt('Barge-in VAD: Wykryto energię mowy użytkownika');
            }
          }
        } else {
          if (this.isUserSpeakingNow && performance.now() - this.lastSpeechTime > this.silenceTimeoutMs) {
            this.isUserSpeakingNow = false;
          }
        }

        if (this.onVadActivityCallback) {
          this.onVadActivityCallback({
            volumeLevel: avg,
            isUserSpeaking: this.isUserSpeakingNow
          });
        }

        this.vadAnimationId = requestAnimationFrame(checkVAD);
      };

      checkVAD();
    } catch (err) {
      console.warn('[AdvancedVoiceEngine] Błąd dostępu do mikrofonu VAD:', err);
    }
  }

  stopMicrophoneVAD() {
    this.latestVolumeLevel = 0;
    this.isUserSpeakingNow = false;
    if (this.vadAnimationId) {
      cancelAnimationFrame(this.vadAnimationId);
      this.vadAnimationId = null;
    }
    if (this.microphoneStream) {
      this.microphoneStream.getTracks().forEach(track => track.stop());
      this.microphoneStream = null;
    }
  }

  getVadSnapshot() {
    return {
      volumeLevel: this.latestVolumeLevel || 0,
      isUserSpeaking: Boolean(this.isUserSpeakingNow),
      isFullDuplexEnabled: Boolean(this.isFullDuplexEnabled)
    };
  }

  /** @param {string} text */
  handleFinalSpeech(text) {
    if (!text || !text.trim()) return;
    const clean = text.trim();
    puffikSpeechEvolution.recordExperience('voice_mic', { utterance: clean });
    if (this.onUserInputCallback) {
      this.onUserInputCallback(clean);
    }
  }

  /** @param {((text: string) => void) | null} cb */
  setUserInputCallback(cb) {
    this.onUserInputCallback = cb;
  }

  /** @param {((payload: { isUserSpeaking: boolean; interim?: string; volumeLevel?: number }) => void) | null} cb */
  setVadActivityCallback(cb) {
    this.onVadActivityCallback = cb;
  }

  /** @param {string} state */
  notifyState(state) {
    this.listeners.forEach(fn => {
      try { fn(state); } catch {}
    });
  }

  /** @param {(state: string) => void} fn */
  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}

export const advancedVoiceEngine = new AdvancedVoiceEngine();
