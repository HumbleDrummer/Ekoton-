// EkotoneSpeechRecognition — Bezpieczny Moduł Wejścia Mikrofonowego (Speech-to-Text)
// Używa Web Speech API (SpeechRecognition / webkitSpeechRecognition) w językach PL / EN.
// Umożliwia użytkownikowi naturalną rozmowę z Ekotone przez mikrofon w przeglądarce.

import { getLang } from '../config/i18n.js';
import { bioAcousticSynth } from '../sound/bioAcousticSynth.js';

export class EkotoneSpeechRecognition {
  /** @param {{ onStart?: (() => void) | null; onResult?: ((text: string, isFinal: boolean) => void) | null; onFinalResult?: ((text: string) => void) | null; onError?: ((err: string) => void) | null; onEnd?: ((text: string) => void) | null }} [options] */
  constructor(options = {}) {
    /** @type {SpeechRecognitionInstance | null} */
    this.recognition = null;
    this.isListening = false;
    this.currentTranscript = '';
    this.callbacks = {
      onStart: options.onStart || null,
      onResult: options.onResult || null,
      onFinalResult: options.onFinalResult || null,
      onError: options.onError || null,
      onEnd: options.onEnd || null
    };

    this.initRecognition();
  }

  isSupported() {
    if (typeof window === 'undefined') return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  initRecognition() {
    if (!this.isSupported()) return;

    try {
      const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognitionClass) return;
      this.recognition = new SpeechRecognitionClass();
      this.recognition.continuous = false;
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;

      this.recognition.onstart = () => {
        this.isListening = true;
        this.currentTranscript = '';
        bioAcousticSynth.playListeningBeep();
        if (this.callbacks.onStart) {
          this.callbacks.onStart();
        }
      };

      this.recognition.onresult = (event) => {
        let interimText = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalText += text;
          } else {
            interimText += text;
          }
        }

        const activeText = finalText || interimText;
        this.currentTranscript = activeText.trim();

        if (this.callbacks.onResult) {
          this.callbacks.onResult(this.currentTranscript, Boolean(finalText));
        }

        if (finalText && this.callbacks.onFinalResult) {
          this.callbacks.onFinalResult(finalText.trim());
        }
      };

      this.recognition.onerror = (event) => {
        const errType = event.error;
        this.isListening = false;
        bioAcousticSynth.playStopListeningBeep();
        if (this.callbacks.onError) {
          this.callbacks.onError(errType);
        }
      };

      this.recognition.onend = () => {
        if (this.isListening) {
          this.isListening = false;
          bioAcousticSynth.playStopListeningBeep();
        }
        if (this.callbacks.onEnd) {
          this.callbacks.onEnd(this.currentTranscript);
        }
      };
    } catch {
      this.recognition = null;
    }
  }

  startListening(customLang = null) {
    if (!this.recognition) {
      this.initRecognition();
      if (!this.recognition) {
        if (this.callbacks.onError) {
          this.callbacks.onError('not-supported');
        }
        return false;
      }
    }

    if (this.isListening) {
      return true;
    }

    try {
      const activeLang = customLang || (getLang() === 'en' ? 'en-US' : 'pl-PL');
      this.recognition.lang = activeLang;
      this.recognition.start();
      return true;
    } catch {
      return false;
    }
  }

  stopListening() {
    if (!this.recognition || !this.isListening) return;
    try {
      this.recognition.stop();
    } catch {}
    this.isListening = false;
  }

  toggleListening(customLang = null) {
    if (this.isListening) {
      this.stopListening();
      return false;
    } else {
      return this.startListening(customLang);
    }
  }
}

export const ekotoneSpeechRecognition = new EkotoneSpeechRecognition();
