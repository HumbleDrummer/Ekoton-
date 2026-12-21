// @ts-nocheck -- TODO: migrate to strict checkJs
// PolishNeuroSynth — Zaawansowany Polski Syntezator Formantowo-Prozodyczny Web Audio API
// Generuje w 100% proceduralnie w czasie rzeczywistym pełen trakt głosowy dla języka polskiego:
// - Krtań F0 (piła + trójkąt z LFO wibratem i krzywą intonacji paroksytonicznej)
// - Równoległy bank filtrów formantowych F1, F2, F3 + rezonator nosowy Fn (ą, ę, m, n, ń)
// - Generator szumu szczelinowego/zwarto-szczelinowego dla ś, ć, ź, ż, sz, cz, rz, ch, dz, dź, dż
// - Analizator widma FFT (AnalyserNode) dla spektrografu w czasie rzeczywistym i animacji viseme 3D

import { analyzePolishText } from '../ai/polishPhoneticAnalyzer.js';

class PolishNeuroSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.analyser = null;
    this.noiseBuffer = null;
    this.isMuted = false;
    this.isPlaying = false;
    this.activeSessionId = 0;
    this.activeNodes = [];
    this.playbackRafId = null;
    this.playbackTimer = null;

    this.telemetry = {
      isPlaying: false,
      mode: 'hybrid',
      activePhoneme: '·',
      activeIpa: ' ',
      activeWord: '',
      activeF0: 210,
      activeF1: 520,
      activeF2: 1480,
      activeF3: 2560,
      nasalGain: 0,
      noiseGain: 0,
      visemeOpenness: 0,
      frameIndex: -1,
      totalFrames: 0
    };
  }

  ensureContext() {
    if (this.ctx && this.ctx.state !== 'closed') {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    try {
      const AudioCtxClass = typeof window !== 'undefined'
        ? (window.AudioContext || window.webkitAudioContext)
        : null;
      if (!AudioCtxClass) return null;

      const ctx = new AudioCtxClass();
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.42, ctx.currentTime);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.12, ctx.currentTime);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.76;

      masterGain.connect(compressor);
      compressor.connect(analyser);
      analyser.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = masterGain;
      this.compressor = compressor;
      this.analyser = analyser;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
      return ctx;
    } catch {
      return null;
    }
  }

  createNoiseBuffer(ctx) {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.floor(sampleRate * 2.0);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Różowawy/biały szum z lekkim wygładzeniem wysokotonowym
    let b0 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.35 * b0 + 0.65 * white;
      data[i] = b0;
    }
    return buffer;
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  getTelemetry() {
    return { ...this.telemetry };
  }

  getAnalyserData(timeDomainArray, frequencyArray) {
    if (!this.analyser) return false;
    try {
      if (timeDomainArray) this.analyser.getByteTimeDomainData(timeDomainArray);
      if (frequencyArray) this.analyser.getByteFrequencyData(frequencyArray);
      return true;
    } catch {
      return false;
    }
  }

  stop() {
    this.activeSessionId += 1;
    this.isPlaying = false;
    if (this.playbackTimer) {
      clearTimeout(this.playbackTimer);
      this.playbackTimer = null;
    }
    if (this.playbackRafId && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.playbackRafId);
      this.playbackRafId = null;
    }

    this.activeNodes.forEach((node) => {
      try {
        if (typeof node.stop === 'function') node.stop();
      } catch {}
      try {
        if (typeof node.disconnect === 'function') node.disconnect();
      } catch {}
    });
    this.activeNodes = [];

    this.telemetry.isPlaying = false;
    this.telemetry.visemeOpenness = 0;
    this.telemetry.frameIndex = -1;
  }

  /**
   * Sprawdza, czy przeglądarka ma faktycznie polski głos systemowy SpeechSynthesis.
   */
  hasPolishSystemVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
    try {
      const voices = window.speechSynthesis.getVoices();
      return Array.isArray(voices) && voices.some((v) => v.lang && v.lang.toLowerCase().startsWith('pl'));
    } catch {
      return false;
    }
  }

  /**
   * Synteza pełnego łańcucha fonemów polskich w Web Audio API (Formanty F1-F3 + Fn + szum).
   * @param {string} text
   * @param {object} options
   *   - pitch (0.6..2.0), rate (0.5..1.8), volume (0..1)
   *   - vibratoDepth (0..1), nasalityGain (0..1.6), sibilanceCrispness (0..1.6), warmthHz (0.7..1.4)
   *   - harmonicBedOnly (boolean: cichszy tor rezonansowy w trybie hybrydowym obok głosu OS)
   *   - modeLabel ('formant' | 'hybrid')
   *   - onFrameChange (fn), onViseme (fn), onComplete (fn)
   */
  speakPolishFormants(text, options = {}) {
    const cleanText = String(text || '').trim();
    if (!cleanText) {
      options.onComplete?.();
      return { started: false, totalDurationMs: 0, plan: null };
    }

    this.stop();
    const sessionId = this.activeSessionId;
    const rate = Math.max(0.5, Math.min(1.8, Number(options.rate) || 1.05));
    const plan = analyzePolishText(cleanText, { rate });

    if (!plan.frames || plan.frames.length === 0) {
      options.onComplete?.();
      return { started: false, totalDurationMs: 0, plan };
    }

    const ctx = this.ensureContext();
    const basePitch = Math.max(0.6, Math.min(2.0, Number(options.pitch) || 1.28));
    const baseF0 = Math.round(146 + (basePitch - 0.5) * 96);
    const volume = Math.max(0, Math.min(1, Number(options.volume ?? 1.0)));
    const harmonicBedOnly = Boolean(options.harmonicBedOnly);
    const vibratoDepth = Math.max(0, Math.min(1, Number(options.vibratoDepth ?? 0.35)));
    const nasalityGainScale = Math.max(0, Math.min(1.8, Number(options.nasalityGain ?? 1.0)));
    const sibilanceScale = Math.max(0, Math.min(1.8, Number(options.sibilanceCrispness ?? 1.0)));
    const warmthScale = Math.max(0.75, Math.min(1.35, Number(options.warmthHz ?? 1.0)));

    this.isPlaying = true;
    this.telemetry.isPlaying = true;
    this.telemetry.mode = options.modeLabel || (harmonicBedOnly ? 'hybrid' : 'formant');
    this.telemetry.totalFrames = plan.frames.length;

    const totalDurationMs = Math.max(360, plan.totalDurationMs);

    if (ctx && !this.isMuted && volume > 0.01) {
      try {
        const now = ctx.currentTime + 0.025;
        const totalSec = totalDurationMs / 1000;
        const stopAt = now + totalSec + 0.08;

        // Źródło krtaniowe: bogaty przebieg saw + miękki triangle + subtelny szum oddechu
        const oscMain = ctx.createOscillator();
        const oscSub = ctx.createOscillator();
        oscMain.type = 'sawtooth';
        oscSub.type = 'triangle';

        // LFO wibrato na F0
        const vibratoLfo = ctx.createOscillator();
        const vibratoGain = ctx.createGain();
        vibratoLfo.type = 'sine';
        vibratoLfo.frequency.setValueAtTime(5.4, now);
        vibratoGain.gain.setValueAtTime(baseF0 * 0.022 * vibratoDepth, now);
        vibratoLfo.connect(vibratoGain);
        vibratoGain.connect(oscMain.frequency);
        vibratoGain.connect(oscSub.frequency);

        const voiceEnv = ctx.createGain();
        voiceEnv.gain.setValueAtTime(0.0001, now);

        const mainOscMix = ctx.createGain();
        mainOscMix.gain.setValueAtTime(0.65, now);
        const subOscMix = ctx.createGain();
        subOscMix.gain.setValueAtTime(0.35, now);

        oscMain.connect(mainOscMix);
        oscSub.connect(subOscMix);
        mainOscMix.connect(voiceEnv);
        subOscMix.connect(voiceEnv);

        // Bank 3 równoległych filtrów formantowych F1, F2, F3 + Rezonator nosowy Fn
        const f1Filter = ctx.createBiquadFilter();
        f1Filter.type = 'bandpass';
        f1Filter.Q.setValueAtTime(5.2, now);
        const f1Gain = ctx.createGain();
        f1Gain.gain.setValueAtTime(0.95, now);

        const f2Filter = ctx.createBiquadFilter();
        f2Filter.type = 'bandpass';
        f2Filter.Q.setValueAtTime(7.8, now);
        const f2Gain = ctx.createGain();
        f2Gain.gain.setValueAtTime(0.60, now);

        const f3Filter = ctx.createBiquadFilter();
        f3Filter.type = 'bandpass';
        f3Filter.Q.setValueAtTime(10.5, now);
        const f3Gain = ctx.createGain();
        f3Gain.gain.setValueAtTime(0.32, now);

        const nasalFilter = ctx.createBiquadFilter();
        nasalFilter.type = 'bandpass';
        nasalFilter.frequency.setValueAtTime(265, now);
        nasalFilter.Q.setValueAtTime(4.8, now);
        const nasalGainNode = ctx.createGain();
        nasalGainNode.gain.setValueAtTime(0.0, now);

        const vocalBusGain = ctx.createGain();
        const leadScale = harmonicBedOnly ? 0.24 : 0.85;
        vocalBusGain.gain.setValueAtTime(volume * leadScale, now);

        voiceEnv.connect(f1Filter);
        voiceEnv.connect(f2Filter);
        voiceEnv.connect(f3Filter);
        voiceEnv.connect(nasalFilter);

        f1Filter.connect(f1Gain);
        f2Filter.connect(f2Gain);
        f3Filter.connect(f3Gain);
        nasalFilter.connect(nasalGainNode);

        f1Gain.connect(vocalBusGain);
        f2Gain.connect(vocalBusGain);
        f3Gain.connect(vocalBusGain);
        nasalGainNode.connect(vocalBusGain);

        // Tor szumowy dla głosek szczelinowych, zwarto-szczelinowych i wybuchowych
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = this.noiseBuffer;
        noiseSrc.loop = true;

        const noiseFilter = ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(3400, now);
        noiseFilter.Q.setValueAtTime(2.0, now);

        const noiseEnv = ctx.createGain();
        noiseEnv.gain.setValueAtTime(0.0001, now);

        const noiseBusScale = harmonicBedOnly ? 0.14 : 0.52;
        const noiseMaster = ctx.createGain();
        noiseMaster.gain.setValueAtTime(volume * noiseBusScale * sibilanceScale, now);

        noiseSrc.connect(noiseFilter);
        noiseFilter.connect(noiseEnv);
        noiseEnv.connect(noiseMaster);
        noiseMaster.connect(this.masterGain || ctx.destination);
        vocalBusGain.connect(this.masterGain || ctx.destination);

        // Harmonogramuj klatka po klatce na osi AudioContext
        plan.frames.forEach((frame) => {
          const t0 = now + frame.offsetMs / 1000;
          const durSec = Math.max(0.03, frame.durationMs / 1000);
          const f0Target = Math.max(85, Math.min(620, baseF0 * (frame.pitchContourMult || 1.0)));

          oscMain.frequency.setTargetAtTime(f0Target, t0, 0.016);
          oscSub.frequency.setTargetAtTime(f0Target * 2.0, t0, 0.016);

          const [f1, f2, f3] = frame.formantsHz || [500, 1400, 2500];
          f1Filter.frequency.setTargetAtTime(Math.max(180, Math.min(1200, f1 * warmthScale)), t0, 0.018);
          f2Filter.frequency.setTargetAtTime(Math.max(550, Math.min(2900, f2 * warmthScale)), t0, 0.018);
          f3Filter.frequency.setTargetAtTime(Math.max(1800, Math.min(4200, f3)), t0, 0.02);

          if (frame.type === 'pause') {
            voiceEnv.gain.setTargetAtTime(0.0001, t0, 0.015);
            nasalGainNode.gain.setTargetAtTime(0.0001, t0, 0.015);
            noiseEnv.gain.setTargetAtTime(0.0001, t0, 0.012);
          } else {
            const voiceLevel = frame.voiced ? (frame.type.includes('vowel') ? 0.92 : 0.62) : 0.03;
            voiceEnv.gain.setTargetAtTime(voiceLevel, t0, 0.014);

            const nasalTarget = (frame.nasalGain || 0) * 0.72 * nasalityGainScale;
            nasalGainNode.gain.setTargetAtTime(nasalTarget, t0, 0.02);

            // Drżące 'r' — lekka modulacja obwiedni na 26 Hz
            if (frame.trill && durSec > 0.05) {
              voiceEnv.gain.setValueAtTime(voiceLevel * 0.45, t0 + durSec * 0.32);
              voiceEnv.gain.setValueAtTime(voiceLevel * 0.9, t0 + durSec * 0.64);
            }

            if (frame.noiseGain > 0.01 && frame.noiseFreqHz > 0) {
              noiseFilter.frequency.setTargetAtTime(frame.noiseFreqHz, t0, 0.012);
              noiseFilter.Q.setTargetAtTime(frame.noiseQ || 2.0, t0, 0.012);

              if (frame.type === 'plosive' || frame.type === 'affricate') {
                // Krótki wybuch / zrywny atak przed szczeliną
                noiseEnv.gain.setValueAtTime(0.001, t0);
                noiseEnv.gain.linearRampToValueAtTime(frame.noiseGain * 0.95, t0 + Math.min(0.022, durSec * 0.25));
                noiseEnv.gain.exponentialRampToValueAtTime(
                  frame.type === 'affricate' ? frame.noiseGain * 0.42 : 0.01,
                  t0 + durSec * 0.85
                );
              } else {
                noiseEnv.gain.setTargetAtTime(frame.noiseGain * 0.65, t0, 0.014);
              }
            } else {
              noiseEnv.gain.setTargetAtTime(0.0001, t0, 0.012);
            }
          }
        });

        // Płynne wygaszenie końcowe
        voiceEnv.gain.setTargetAtTime(0.0001, now + totalSec, 0.02);
        noiseEnv.gain.setTargetAtTime(0.0001, now + totalSec, 0.02);

        oscMain.start(now);
        oscSub.start(now);
        vibratoLfo.start(now);
        noiseSrc.start(now);

        oscMain.stop(stopAt);
        oscSub.stop(stopAt);
        vibratoLfo.stop(stopAt);
        noiseSrc.stop(stopAt);

        this.activeNodes = [oscMain, oscSub, vibratoLfo, noiseSrc, vocalBusGain, noiseMaster];
      } catch {
        // Fallback do śledzenia wizualnego bez AudioContext
      }
    }

    // Pętla śledzenia postępu klatek fonetycznych dla spektrografu oraz animacji 3D pyszczka
    const startedAtMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let lastEmittedIndex = -1;

    const tickProgress = () => {
      if (sessionId !== this.activeSessionId) return;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const elapsed = nowMs - startedAtMs;

      if (elapsed >= totalDurationMs) {
        this.isPlaying = false;
        this.telemetry.isPlaying = false;
        this.telemetry.visemeOpenness = 0;
        this.telemetry.frameIndex = -1;
        options.onViseme?.(0);
        options.onFrameChange?.(null, -1);
        options.onComplete?.();
        return;
      }

      // Znajdź aktywny fonem dla elapsed
      let foundIdx = -1;
      for (let idx = 0; idx < plan.frames.length; idx++) {
        const f = plan.frames[idx];
        if (elapsed >= f.offsetMs && elapsed < f.offsetMs + f.durationMs) {
          foundIdx = idx;
          break;
        }
      }

      if (foundIdx >= 0) {
        const f = plan.frames[foundIdx];
        const f0Now = Math.round(baseF0 * (f.pitchContourMult || 1.0));
        this.telemetry.activePhoneme = f.symbol;
        this.telemetry.activeIpa = f.ipa;
        this.telemetry.activeWord = f.word || '';
        this.telemetry.activeF0 = f0Now;
        this.telemetry.activeF1 = f.formantsHz?.[0] || 450;
        this.telemetry.activeF2 = f.formantsHz?.[1] || 1450;
        this.telemetry.activeF3 = f.formantsHz?.[2] || 2500;
        this.telemetry.nasalGain = f.nasalGain || 0;
        this.telemetry.noiseGain = f.noiseGain || 0;
        this.telemetry.visemeOpenness = f.visemeOpenness || 0;
        this.telemetry.frameIndex = foundIdx;

        if (foundIdx !== lastEmittedIndex) {
          lastEmittedIndex = foundIdx;
          options.onViseme?.(f.visemeOpenness);
          options.onFrameChange?.(f, foundIdx);
        }
      }

      if (typeof requestAnimationFrame === 'function') {
        this.playbackRafId = requestAnimationFrame(tickProgress);
      } else {
        this.playbackTimer = setTimeout(tickProgress, 35);
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      this.playbackRafId = requestAnimationFrame(tickProgress);
    } else {
      this.playbackTimer = setTimeout(tickProgress, 25);
    }

    return { started: true, totalDurationMs, plan };
  }
}

export const polishNeuroSynth = new PolishNeuroSynth();
