// BioAcousticSynth — Proceduralny Syntezator Biomechaniczny Ekotone 3D
// Działa w 100% w oparciu o Web Audio API bez zewnętrznych plików audio (.mp3 / .wav).
// Zapewnia urocze, organiczne ćwierknięcia kwantowe, akordy kryształowe awansu oraz sygnały mikrofonu.

class BioAcousticSynth {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
    /** @type {GainNode | null} */
    this.masterGain = null;
    this.isMuted = false;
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

      this.ctx = new AudioCtxClass();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.22, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);
      return this.ctx;
    } catch {
      return null;
    }
  }

  /** @param {boolean} muted */
  setMuted(muted) {
    this.isMuted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.22, this.ctx.currentTime, 0.05);
    }
  }

  // Urocze ćwierknięcie biomechaniczne przy rozpoczęciu mowy lub reakcji stworka
  /** @param {{ freq?: number; duration?: number; volume?: number }} [options] */
  playChirp(options = {}) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const baseFreq = options.freq || (520 + Math.random() * 140);
    const duration = options.duration || 0.16;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 0.8, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.6, now + duration * 0.45);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, now + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.35 * (options.volume || 1.0), now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain || ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  // Kryształowy arpeggiowany akord kwantowy przy awansie na wyższy poziom ewolucji mowy
  playLevelUpChime(level = 2) {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Skala pentatoniczna kwantowa (C-dur / Lydian)
    const baseNotes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50];
    const offset = Math.min(3, Math.max(0, level - 1));
    const chordNotes = baseNotes.slice(offset, offset + 4);

    chordNotes.forEach((freq, idx) => {
      const startTime = now + idx * 0.09;
      const noteDur = 0.65;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 1.5, startTime);
      filter.Q.setValueAtTime(3.0, startTime);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(0.28, startTime + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + noteDur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain || ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + noteDur);
    });
  }

  // Dźwięk startu nasłuchiwania mikrofonu (przyjazny ton wznoszący)
  playListeningBeep() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [440, 660].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);

      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.2, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);

      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.14);
    });
  }

  // Dźwięk zakończenia nasłuchiwania mikrofonu (delikatny ton opadający)
  playStopListeningBeep() {
    if (this.isMuted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    [660, 440].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);

      gain.gain.setValueAtTime(0.001, now + i * 0.08);
      gain.gain.linearRampToValueAtTime(0.18, now + i * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);

      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.14);
    });
  }
}

export const bioAcousticSynth = new BioAcousticSynth();
