// QuantumAudioSynth — Proceduralny syntezator kwantowy Web Audio API
// Mapuje entropię splątania, fazę Blocha, kolaps pomiaru i cykl dekodera MWPM na czyste akordy harmoniczne.

class QuantumAudioSynth {
  constructor() {
    /** @type {AudioContext | null} */
    this.ctx = null;
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * @param {number} freq
   * @param {number} [durationSec]
   * @param {number} [gainPeak]
   * @param {OscillatorType} [type]
   * @param {number} [delaySec]
   */
  _playTone(freq, durationSec = 0.28, gainPeak = 0.055, type = 'sine', delaySec = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(80, Math.min(2400, freq)), now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playCollapseChime(bitstring = '00', entanglement = 0.5) {
    const val = parseInt(String(bitstring || '0'), 2) || 0;
    const scaleNotes = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
    const root = scaleNotes[val % scaleNotes.length];
    const fifth = root * 1.498;
    const octave = root * 2.0;

    this._playTone(root, 0.34, 0.06, 'sine', 0);
    this._playTone(fifth, 0.28, 0.04, 'triangle', 0.03);
    if (entanglement > 0.2) {
      this._playTone(octave, 0.36, 0.035, 'sine', 0.07);
    }
  }

  playGatePulse(gate = 'H', entanglement = 0) {
    const base = gate === 'CNOT' || gate === 'CZ' || gate === 'CCX' ? 440 : 349.23;
    this._playTone(base * (1 + entanglement * 0.25), 0.16, 0.035, 'sine', 0);
    if (gate === 'CNOT' || gate === 'CCX') {
      this._playTone(base * 1.5, 0.2, 0.028, 'triangle', 0.04);
    }
  }

  playQecRecoverySweep(fixes = 1) {
    const steps = Math.min(4, Math.max(2, fixes));
    for (let i = 0; i < steps; i++) {
      this._playTone(392 * Math.pow(1.122, i * 2), 0.18, 0.035, 'triangle', i * 0.055);
    }
  }

  playRecohereShimmer() {
    this._playTone(329.63, 0.22, 0.025, 'sine', 0);
    this._playTone(493.88, 0.26, 0.022, 'sine', 0.045);
  }
}

export const quantumAudioSynth = new QuantumAudioSynth();
