// @ts-nocheck -- TODO: migrate to strict checkJs
// Ekotone Quantum Core Engine — Hard Master Architect Statevector & Stabilizer Simulator
// Czysty moduł ESM (Node + Browser): rejestry wielokubitowe C^(2^N) (N <= 6),
// dekoherencja T1/T2, wektory Blocha, entropia splątania oraz dekoder Surface Code MWPM.

const SQRT1_2 = Math.SQRT1_2;

export const QUANTUM_GATE_DEFS = Object.freeze({
  I: { id: 'I', label: 'I', category: 'single', params: 0, descPl: 'Bramka tożsamości (opóźnienie cyklu)', descEn: 'Identity gate' },
  H: { id: 'H', label: 'H', category: 'single', params: 0, descPl: 'Bramka Hadamarda (superpozycja równomierna)', descEn: 'Hadamard gate (equal superposition)' },
  X: { id: 'X', label: 'X', category: 'single', params: 0, descPl: 'Pauli-X (kwantowy NOT / bit-flip)', descEn: 'Pauli-X (quantum NOT)' },
  Y: { id: 'Y', label: 'Y', category: 'single', params: 0, descPl: 'Pauli-Y (rotacja π wokół osi Y)', descEn: 'Pauli-Y gate' },
  Z: { id: 'Z', label: 'Z', category: 'single', params: 0, descPl: 'Pauli-Z (odwrócenie fazy |1⟩ → -|1⟩)', descEn: 'Pauli-Z (phase flip)' },
  S: { id: 'S', label: 'S', category: 'single', params: 0, descPl: 'Bramka fazy π/2 (pierwiastek z Z)', descEn: 'Phase S gate (π/2)' },
  T: { id: 'T', label: 'T', category: 'single', params: 0, descPl: 'Bramka π/8 (uniwersalność nietopologiczna)', descEn: 'T gate (π/8 magic gate)' },
  RX: { id: 'RX', label: 'Rx', category: 'param', params: 1, descPl: 'Rotacja ciągła Rx(θ) wokół osi X', descEn: 'Continuous Rx(θ) rotation' },
  RY: { id: 'RY', label: 'Ry', category: 'param', params: 1, descPl: 'Rotacja ciągła Ry(θ) wokół osi Y', descEn: 'Continuous Ry(θ) rotation' },
  RZ: { id: 'RZ', label: 'Rz', category: 'param', params: 1, descPl: 'Rotacja ciągła Rz(θ) wokół osi Z', descEn: 'Continuous Rz(θ) rotation' },
  CNOT: { id: 'CNOT', label: 'CX', category: 'two', params: 0, descPl: 'Kontrolowany NOT (generator splątania Bella)', descEn: 'Controlled-NOT (Bell entangler)' },
  CZ: { id: 'CZ', label: 'CZ', category: 'two', params: 0, descPl: 'Kontrolowana faza Z (bramka symetryczna)', descEn: 'Controlled-Z phase gate' },
  CRZ: { id: 'CRZ', label: 'CRz', category: 'two_param', params: 1, descPl: 'Kontrolowana rotacja fazy (dla QFT)', descEn: 'Controlled-Rz phase rotation' },
  SWAP: { id: 'SWAP', label: 'SW', category: 'two', params: 0, descPl: 'Zamiana stanów dwóch kubitów', descEn: 'Two-qubit SWAP gate' },
  CCX: { id: 'CCX', label: 'CCX', category: 'three', params: 0, descPl: 'Bramka Toffolego (odwracalny AND)', descEn: 'Toffoli controlled-controlled-NOT' }
});

export const QUANTUM_PRESET_CIRCUITS = Object.freeze([
  {
    id: 'bell',
    namePl: 'Para Bella |Φ+⟩ (Ekotone–Puffik)',
    nameEn: 'Bell Pair |Φ+⟩ (Ekotone–Puffik)',
    numQubits: 2,
    descPl: 'Maksymalnie splątany stan dwóch kubitów: pomiar Ekotone natychmiast determinuje stan Puffika.',
    descEn: 'Maximally entangled two-qubit Bell state linking Ekotone and Puffik.',
    gates: [
      { gate: 'H', target: 0 },
      { gate: 'CNOT', control: 0, target: 1 }
    ]
  },
  {
    id: 'ghz',
    namePl: 'Stan GHZ (4 Kubity Splątane)',
    nameEn: '4-Qubit GHZ Cat State',
    numQubits: 4,
    descPl: 'Kaskada splątania Greenbergera–Horne’a–Zeilingera (|0000⟩ + |1111⟩)/√2.',
    descEn: '4-qubit Greenberger-Horne-Zeilinger multipartite entanglement.',
    gates: [
      { gate: 'H', target: 0 },
      { gate: 'CNOT', control: 0, target: 1 },
      { gate: 'CNOT', control: 1, target: 2 },
      { gate: 'CNOT', control: 2, target: 3 }
    ]
  },
  {
    id: 'teleport',
    namePl: 'Teleportacja Stanu Ekotone → Puffik',
    nameEn: 'Quantum State Teleportation (3Q)',
    numQubits: 3,
    descPl: 'Przygotowuje stan arbitralny na q0, splątuje q1–q2 i transferuje amplitudę bez kopiowania.',
    descEn: 'Prepares payload on q0, creates Bell channel q1-q2, and teleports quantum phase.',
    gates: [
      { gate: 'RY', target: 0, theta: 1.0471975512 },
      { gate: 'RZ', target: 0, theta: 0.7853981634 },
      { gate: 'H', target: 1 },
      { gate: 'CNOT', control: 1, target: 2 },
      { gate: 'CNOT', control: 0, target: 1 },
      { gate: 'H', target: 0 },
      { gate: 'CNOT', control: 1, target: 2 },
      { gate: 'CZ', control: 0, target: 2 }
    ]
  },
  {
    id: 'qft',
    namePl: 'Kwantowa Transformata Fouriera (4Q QFT)',
    nameEn: 'Quantum Fourier Transform (4Q)',
    numQubits: 4,
    descPl: 'Serce algorytmu Shora i estymacji fazy — interferencja fazowa w pełnej arytmetyce zespolonej.',
    descEn: '4-qubit Quantum Fourier Transform with controlled phase rotations.',
    gates: [
      { gate: 'X', target: 0 },
      { gate: 'X', target: 2 },
      { gate: 'H', target: 0 },
      { gate: 'CRZ', control: 1, target: 0, theta: Math.PI / 2 },
      { gate: 'CRZ', control: 2, target: 0, theta: Math.PI / 4 },
      { gate: 'CRZ', control: 3, target: 0, theta: Math.PI / 8 },
      { gate: 'H', target: 1 },
      { gate: 'CRZ', control: 2, target: 1, theta: Math.PI / 2 },
      { gate: 'CRZ', control: 3, target: 1, theta: Math.PI / 4 },
      { gate: 'H', target: 2 },
      { gate: 'CRZ', control: 3, target: 2, theta: Math.PI / 2 },
      { gate: 'H', target: 3 },
      { gate: 'SWAP', control: 0, target: 3 },
      { gate: 'SWAP', control: 1, target: 2 }
    ]
  },
  {
    id: 'grover',
    namePl: 'Algorytm Grovera (Wzmocnienie |101⟩)',
    nameEn: 'Grover Search (Target |101⟩)',
    numQubits: 3,
    descPl: 'Kwadratowe przyspieszenie przeszukiwania przestrzeni stanów przez wyrocznię fazową i dyfuzor.',
    descEn: 'Phase oracle + diffusion operator amplifying |101⟩ probability.',
    gates: [
      { gate: 'H', target: 0 },
      { gate: 'H', target: 1 },
      { gate: 'H', target: 2 },
      // Oracle for |101> (q0=1, q1=0, q2=1): X(1), H(2), CCX(0,1,2), H(2), X(1)
      { gate: 'X', target: 1 },
      { gate: 'H', target: 2 },
      { gate: 'CCX', control: 0, control2: 1, target: 2 },
      { gate: 'H', target: 2 },
      { gate: 'X', target: 1 },
      // Diffuser: H all, X all, H(2), CCX(0,1,2), H(2), X all, H all
      { gate: 'H', target: 0 },
      { gate: 'H', target: 1 },
      { gate: 'H', target: 2 },
      { gate: 'X', target: 0 },
      { gate: 'X', target: 1 },
      { gate: 'X', target: 2 },
      { gate: 'H', target: 2 },
      { gate: 'CCX', control: 0, control2: 1, target: 2 },
      { gate: 'H', target: 2 },
      { gate: 'X', target: 0 },
      { gate: 'X', target: 1 },
      { gate: 'X', target: 2 },
      { gate: 'H', target: 0 },
      { gate: 'H', target: 1 },
      { gate: 'H', target: 2 }
    ]
  },
  {
    id: 'hardmaster',
    namePl: 'Matryca Czasowo-Kryształowa (6 Kubitów)',
    nameEn: '6-Qubit Floquet Time-Crystal Matrix',
    numQubits: 6,
    descPl: 'Sześciokubitowa wielowarstwowa sieć splotów fazowych i bramek Toffolego dla 64 stanów bazowych.',
    descEn: '6-qubit deep entangling lattice exercising all 64 complex basis states.',
    gates: [
      { gate: 'H', target: 0 },
      { gate: 'RY', target: 1, theta: 1.2 },
      { gate: 'H', target: 2 },
      { gate: 'CNOT', control: 0, target: 3 },
      { gate: 'CNOT', control: 1, target: 4 },
      { gate: 'CNOT', control: 2, target: 5 },
      { gate: 'CRZ', control: 3, target: 4, theta: 1.5707963 },
      { gate: 'CCX', control: 0, control2: 1, target: 5 },
      { gate: 'T', target: 2 },
      { gate: 'CZ', control: 4, target: 5 }
    ]
  }
]);

export class QuantumStatevector {
  constructor(numQubits = 2) {
    this.setNumQubits(numQubits);
  }

  setNumQubits(n) {
    const clamped = Math.max(1, Math.min(6, Math.round(Number(n) || 2)));
    this.numQubits = clamped;
    this.dim = 1 << clamped;
    this.re = new Float64Array(this.dim);
    this.im = new Float64Array(this.dim);
    this.resetZero();
  }

  resetZero() {
    this.re.fill(0);
    this.im.fill(0);
    this.re[0] = 1.0;
  }

  clone() {
    const copy = new QuantumStatevector(this.numQubits);
    copy.re.set(this.re);
    copy.im.set(this.im);
    return copy;
  }

  normalize() {
    let normSq = 0;
    for (let i = 0; i < this.dim; i++) {
      normSq += this.re[i] * this.re[i] + this.im[i] * this.im[i];
    }
    if (normSq <= 1e-14) {
      this.resetZero();
      return;
    }
    const inv = 1 / Math.sqrt(normSq);
    for (let i = 0; i < this.dim; i++) {
      this.re[i] *= inv;
      this.im[i] *= inv;
    }
  }

  // Konwencja indeksowania: q0 = najstarszy bit (MSB: bit = numQubits - 1 - q)
  _mask(q) {
    return 1 << (this.numQubits - 1 - q);
  }

  applySingleMatrix(target, u00r, u00i, u01r, u01i, u10r, u10i, u11r, u11i) {
    if (target < 0 || target >= this.numQubits) return;
    const bit = this._mask(target);
    const re = this.re;
    const im = this.im;
    for (let i = 0; i < this.dim; i++) {
      if ((i & bit) !== 0) continue;
      const j = i | bit;
      const a0r = re[i];
      const a0i = im[i];
      const a1r = re[j];
      const a1i = im[j];

      re[i] = u00r * a0r - u00i * a0i + u01r * a1r - u01i * a1i;
      im[i] = u00r * a0i + u00i * a0r + u01r * a1i + u01i * a1r;
      re[j] = u10r * a0r - u10i * a0i + u11r * a1r - u11i * a1i;
      im[j] = u10r * a0i + u10i * a0r + u11r * a1i + u11i * a1r;
    }
  }

  applyGate(op) {
    if (!op || !op.gate) return;
    const g = String(op.gate).toUpperCase();
    const t = Math.max(0, Math.min(this.numQubits - 1, Number(op.target) || 0));
    const c = op.control !== undefined ? Math.max(0, Math.min(this.numQubits - 1, Number(op.control) || 0)) : (t === 0 ? Math.min(1, this.numQubits - 1) : 0);
    const c2 = op.control2 !== undefined ? Math.max(0, Math.min(this.numQubits - 1, Number(op.control2) || 0)) : Math.min(this.numQubits - 1, 1);
    const theta = Number.isFinite(Number(op.theta)) ? Number(op.theta) : Math.PI / 2;

    switch (g) {
      case 'I':
        return;
      case 'H':
        this.applySingleMatrix(t, SQRT1_2, 0, SQRT1_2, 0, SQRT1_2, 0, -SQRT1_2, 0);
        return;
      case 'X':
        this.applySingleMatrix(t, 0, 0, 1, 0, 1, 0, 0, 0);
        return;
      case 'Y':
        this.applySingleMatrix(t, 0, 0, 0, -1, 0, 1, 0, 0);
        return;
      case 'Z':
        this.applySingleMatrix(t, 1, 0, 0, 0, 0, 0, -1, 0);
        return;
      case 'S':
        this.applySingleMatrix(t, 1, 0, 0, 0, 0, 0, 0, 1);
        return;
      case 'SDG':
        this.applySingleMatrix(t, 1, 0, 0, 0, 0, 0, 0, -1);
        return;
      case 'T': {
        const c4 = Math.SQRT1_2;
        this.applySingleMatrix(t, 1, 0, 0, 0, 0, 0, c4, c4);
        return;
      }
      case 'TDG': {
        const c4 = Math.SQRT1_2;
        this.applySingleMatrix(t, 1, 0, 0, 0, 0, 0, c4, -c4);
        return;
      }
      case 'RX': {
        const ct = Math.cos(theta / 2);
        const st = Math.sin(theta / 2);
        this.applySingleMatrix(t, ct, 0, 0, -st, 0, -st, ct, 0);
        return;
      }
      case 'RY': {
        const ct = Math.cos(theta / 2);
        const st = Math.sin(theta / 2);
        this.applySingleMatrix(t, ct, 0, -st, 0, st, 0, ct, 0);
        return;
      }
      case 'RZ': {
        const ct = Math.cos(theta / 2);
        const st = Math.sin(theta / 2);
        this.applySingleMatrix(t, ct, -st, 0, 0, 0, 0, ct, st);
        return;
      }
      case 'CNOT':
      case 'CX': {
        if (this.numQubits < 2 || c === t) return;
        const cBit = this._mask(c);
        const tBit = this._mask(t);
        for (let i = 0; i < this.dim; i++) {
          if ((i & cBit) !== 0 && (i & tBit) === 0) {
            const j = i | tBit;
            const tr = this.re[i];
            const ti = this.im[i];
            this.re[i] = this.re[j];
            this.im[i] = this.im[j];
            this.re[j] = tr;
            this.im[j] = ti;
          }
        }
        return;
      }
      case 'CZ': {
        if (this.numQubits < 2 || c === t) return;
        const maskBoth = this._mask(c) | this._mask(t);
        for (let i = 0; i < this.dim; i++) {
          if ((i & maskBoth) === maskBoth) {
            this.re[i] = -this.re[i];
            this.im[i] = -this.im[i];
          }
        }
        return;
      }
      case 'CRZ': {
        if (this.numQubits < 2 || c === t) return;
        const cBit = this._mask(c);
        const tBit = this._mask(t);
        const ct = Math.cos(theta / 2);
        const st = Math.sin(theta / 2);
        for (let i = 0; i < this.dim; i++) {
          if ((i & cBit) !== 0) {
            const sign = (i & tBit) === 0 ? -1 : 1;
            const pr = ct;
            const pi = sign * st;
            const r = this.re[i];
            const im = this.im[i];
            this.re[i] = r * pr - im * pi;
            this.im[i] = r * pi + im * pr;
          }
        }
        return;
      }
      case 'SWAP': {
        if (this.numQubits < 2 || c === t) return;
        const b1 = this._mask(c);
        const b2 = this._mask(t);
        for (let i = 0; i < this.dim; i++) {
          const has1 = (i & b1) !== 0;
          const has2 = (i & b2) !== 0;
          if (!has1 && has2) {
            const j = (i | b1) & ~b2;
            const tr = this.re[i];
            const ti = this.im[i];
            this.re[i] = this.re[j];
            this.im[i] = this.im[j];
            this.re[j] = tr;
            this.im[j] = ti;
          }
        }
        return;
      }
      case 'CCX': {
        if (this.numQubits < 3 || c === t || c2 === t || c === c2) return;
        const cMask = this._mask(c) | this._mask(c2);
        const tBit = this._mask(t);
        for (let i = 0; i < this.dim; i++) {
          if ((i & cMask) === cMask && (i & tBit) === 0) {
            const j = i | tBit;
            const tr = this.re[i];
            const ti = this.im[i];
            this.re[i] = this.re[j];
            this.im[i] = this.im[j];
            this.re[j] = tr;
            this.im[j] = ti;
          }
        }
        return;
      }
      default:
        return;
    }
  }

  /**
   * Symulacja dekoherencji termicznej i fazowej na podstawie T1/T2 i błędu bramki.
   */
  applyDecoherenceStep(phaseNoiseSigma = 0.01, dampingGamma = 0.005, rng = Math.random) {
    if (phaseNoiseSigma <= 0 && dampingGamma <= 0) return;
    // Amplitudowe tłumienie ku |0...0> + dryf fazowy dla każdego stanu bazowego
    const keep = Math.sqrt(Math.max(0.5, 1 - dampingGamma));
    let leakProb = 0;
    for (let i = 1; i < this.dim; i++) {
      const p = this.re[i] * this.re[i] + this.im[i] * this.im[i];
      leakProb += p * dampingGamma;
      const phi = (rng() - 0.5) * 2 * phaseNoiseSigma * (1 + (i % this.numQubits) * 0.2);
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const nr = (this.re[i] * cp - this.im[i] * sp) * keep;
      const ni = (this.re[i] * sp + this.im[i] * cp) * keep;
      this.re[i] = nr;
      this.im[i] = ni;
    }
    const p0 = this.re[0] * this.re[0] + this.im[0] * this.im[0] + leakProb;
    const curr0 = Math.sqrt(this.re[0] * this.re[0] + this.im[0] * this.im[0]);
    if (curr0 > 1e-12) {
      const scale0 = Math.sqrt(p0) / curr0;
      this.re[0] *= scale0;
      this.im[0] *= scale0;
    } else {
      this.re[0] = Math.sqrt(p0);
      this.im[0] = 0;
    }
    this.normalize();
  }

  getProbabilities() {
    const probs = new Float64Array(this.dim);
    for (let i = 0; i < this.dim; i++) {
      probs[i] = this.re[i] * this.re[i] + this.im[i] * this.im[i];
    }
    return probs;
  }

  /**
   * Oblicza zredukowaną macierz gęstości ρ_q i wektor Blocha (x, y, z) dla kubitu q.
   */
  getBlochVector(q = 0) {
    if (q < 0 || q >= this.numQubits) {
      return { x: 0, y: 0, z: 1, purity: 1, p0: 1, p1: 0, phaseRad: 0 };
    }
    const bit = this._mask(q);
    let rho00 = 0;
    let rho11 = 0;
    let rho01r = 0;
    let rho01i = 0;

    for (let i = 0; i < this.dim; i++) {
      if ((i & bit) !== 0) continue;
      const j = i | bit;
      const a0r = this.re[i];
      const a0i = this.im[i];
      const a1r = this.re[j];
      const a1i = this.im[j];

      rho00 += a0r * a0r + a0i * a0i;
      rho11 += a1r * a1r + a1i * a1i;
      // rho01 = <0|rho|1> = sum a0 * conj(a1)
      rho01r += a0r * a1r + a0i * a1i;
      rho01i += a0i * a1r - a0r * a1i;
    }

    const x = 2 * rho01r;
    const y = -2 * rho01i;
    const z = rho00 - rho11;
    const rSq = Math.min(1, x * x + y * y + z * z);
    const purity = 0.5 * (1 + rSq);
    const phaseRad = Math.atan2(y, x);
    return {
      x: parseFloat(x.toFixed(4)),
      y: parseFloat(y.toFixed(4)),
      z: parseFloat(z.toFixed(4)),
      purity: parseFloat(purity.toFixed(4)),
      p0: parseFloat(rho00.toFixed(4)),
      p1: parseFloat(rho11.toFixed(4)),
      phaseRad: parseFloat(phaseRad.toFixed(4))
    };
  }

  /**
   * Entropia splątania von Neumanna pierwszego kubitu względem reszty rejestru (0..1 ebit).
   */
  getEntanglementEntropy(qubit = 0) {
    const b = this.getBlochVector(qubit);
    const r = Math.min(1, Math.sqrt(b.x * b.x + b.y * b.y + b.z * b.z));
    const l1 = Math.max(0, Math.min(1, 0.5 * (1 + r)));
    const l2 = Math.max(0, Math.min(1, 0.5 * (1 - r)));
    let s = 0;
    if (l1 > 1e-12) s -= l1 * Math.log2(l1);
    if (l2 > 1e-12) s -= l2 * Math.log2(l2);
    return parseFloat(Math.max(0, Math.min(1, s)).toFixed(4));
  }

  measureAll(rng = Math.random, collapse = true) {
    const probs = this.getProbabilities();
    const u = rng();
    let acc = 0;
    let outcome = this.dim - 1;
    for (let i = 0; i < this.dim; i++) {
      acc += probs[i];
      if (u <= acc) {
        outcome = i;
        break;
      }
    }
    const bitstring = outcome.toString(2).padStart(this.numQubits, '0');
    if (collapse) {
      this.re.fill(0);
      this.im.fill(0);
      this.re[outcome] = 1.0;
    }
    return {
      index: outcome,
      bitstring,
      probability: probs[outcome]
    };
  }

  sampleShots(shots = 1024, rng = Math.random) {
    const probs = this.getProbabilities();
    const counts = new Map();
    const nShots = Math.max(1, Math.min(10000, Math.round(shots)));
    const cdf = new Float64Array(this.dim);
    let acc = 0;
    for (let i = 0; i < this.dim; i++) {
      acc += probs[i];
      cdf[i] = acc;
    }
    for (let s = 0; s < nShots; s++) {
      const u = rng();
      let idx = this.dim - 1;
      for (let i = 0; i < this.dim; i++) {
        if (u <= cdf[i]) {
          idx = i;
          break;
        }
      }
      const key = idx.toString(2).padStart(this.numQubits, '0');
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([bitstring, count]) => ({
        bitstring,
        count,
        ratio: parseFloat((count / nShots).toFixed(4))
      }))
      .sort((a, b) => b.count - a.count);
  }
}

/**
 * Symulator siatki Korekcji Błędów Surface Code (d = 3, 5, 7) z dekoderem MWPM.
 */
export class SurfaceCodePatch {
  constructor(distance = 3) {
    this.setDistance(distance);
  }

  setDistance(d) {
    const valid = [3, 5, 7].includes(Number(d)) ? Number(d) : 3;
    this.distance = valid;
    this.nData = valid * valid;
    this.xErrors = new Uint8Array(this.nData);
    this.zErrors = new Uint8Array(this.nData);
    this.lastDecoderLog = [];
    this.totalCorrected = 0;
    this.logicalFailures = 0;
  }

  reset() {
    this.xErrors.fill(0);
    this.zErrors.fill(0);
    this.lastDecoderLog = [];
  }

  injectError(row, col, pauli = 'X') {
    if (row < 0 || row >= this.distance || col < 0 || col >= this.distance) return;
    const idx = row * this.distance + col;
    const p = String(pauli || 'X').toUpperCase();
    if (p === 'X' || p === 'Y') this.xErrors[idx] ^= 1;
    if (p === 'Z' || p === 'Y') this.zErrors[idx] ^= 1;
  }

  injectStochasticNoise(physicalErrorRate = 0.04, rng = Math.random) {
    const p = Math.max(0, Math.min(0.45, Number(physicalErrorRate) || 0));
    let injected = 0;
    for (let r = 0; r < this.distance; r++) {
      for (let c = 0; c < this.distance; c++) {
        const u = rng();
        if (u < p * 0.45) {
          this.injectError(r, c, 'X');
          injected++;
        } else if (u < p * 0.9) {
          this.injectError(r, c, 'Z');
          injected++;
        } else if (u < p) {
          this.injectError(r, c, 'Y');
          injected++;
        }
      }
    }
    return injected;
  }

  /**
   * Oblicza syndromy stabilizatorów Z (wykrywające błędy X) oraz X (wykrywające błędy Z).
   */
  getSyndromes() {
    const d = this.distance;
    const zSyndromes = []; // parzystość X na stabilizatorach między kolumnami/wierszami
    const xSyndromes = [];

    for (let r = 0; r < d - 1; r++) {
      for (let c = 0; c < d; c++) {
        // Pionowe/plakietkowe stabilizatory Z wykrywające błędy X
        const a = r * d + c;
        const b = (r + 1) * d + c;
        const parityX = this.xErrors[a] ^ this.xErrors[b];
        zSyndromes.push({
          id: `SZ_${r}_${c}`,
          r,
          c,
          active: parityX === 1
        });
      }
    }

    for (let r = 0; r < d; r++) {
      for (let c = 0; c < d - 1; c++) {
        const a = r * d + c;
        const b = r * d + (c + 1);
        const parityZ = this.zErrors[a] ^ this.zErrors[b];
        xSyndromes.push({
          id: `SX_${r}_${c}`,
          r,
          c,
          active: parityZ === 1
        });
      }
    }

    return {
      zSyndromes,
      xSyndromes,
      activeCount: zSyndromes.filter((s) => s.active).length + xSyndromes.filter((s) => s.active).length
    };
  }

  /**
   * Sprawdza logiczne obserwable Z_L (wiersz 0 błędy X) oraz X_L (kolumna 0 błędy Z).
   */
  hasLogicalError() {
    let xParity = 0;
    let zParity = 0;
    for (let c = 0; c < this.distance; c++) {
      xParity ^= this.xErrors[c];
    }
    for (let r = 0; r < this.distance; r++) {
      zParity ^= this.zErrors[r * this.distance];
    }
    return {
      logicalX: xParity === 1,
      logicalZ: zParity === 1,
      failed: xParity === 1 || zParity === 1
    };
  }

  /**
   * Dekoder parowania minimalnej wagi (MWPM heuristic) parujący syndromy w obrębie kolumn/wierszy do najbliższych granic.
   */
  runMwpmDecoder() {
    const d = this.distance;
    const logs = [];
    let fixes = 0;

    // 1. Korekcja błędów X po kolumnach (z użyciem parzystości w kolumnie i najbliższej granicy r=0 lub r=d-1)
    for (let c = 0; c < d; c++) {
      const defRows = [];
      for (let r = 0; r < d - 1; r++) {
        if ((this.xErrors[r * d + c] ^ this.xErrors[(r + 1) * d + c]) === 1) {
          defRows.push(r);
        }
      }
      if (defRows.length === 0) continue;

      if (defRows.length === 1) {
        const rDef = defRows[0];
        // Koszt naprawy do górnej granicy (0..rDef) vs dolnej (rDef+1..d-1)
        const topLen = rDef + 1;
        const botLen = d - 1 - rDef;
        if (topLen <= botLen) {
          for (let rr = 0; rr <= rDef; rr++) {
            this.xErrors[rr * d + c] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-X kol.${c}: ścieżka do granicy górnej (${topLen}q)`);
        } else {
          for (let rr = rDef + 1; rr < d; rr++) {
            this.xErrors[rr * d + c] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-X kol.${c}: ścieżka do granicy dolnej (${botLen}q)`);
        }
      } else {
        for (let k = 0; k + 1 < defRows.length; k += 2) {
          const r1 = defRows[k];
          const r2 = defRows[k + 1];
          for (let rr = r1 + 1; rr <= r2; rr++) {
            this.xErrors[rr * d + c] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-X kol.${c}: sparowano syndromy r=${r1}↔${r2}`);
        }
        if (defRows.length % 2 === 1) {
          const rLast = defRows[defRows.length - 1];
          for (let rr = rLast + 1; rr < d; rr++) {
            this.xErrors[rr * d + c] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-X kol.${c}: domknięcie do granicy dolnej`);
        }
      }
    }

    // 2. Korekcja błędów Z po wierszach
    for (let r = 0; r < d; r++) {
      const defCols = [];
      for (let c = 0; c < d - 1; c++) {
        if ((this.zErrors[r * d + c] ^ this.zErrors[r * d + (c + 1)]) === 1) {
          defCols.push(c);
        }
      }
      if (defCols.length === 0) continue;

      if (defCols.length === 1) {
        const cDef = defCols[0];
        const leftLen = cDef + 1;
        const rightLen = d - 1 - cDef;
        if (leftLen <= rightLen) {
          for (let cc = 0; cc <= cDef; cc++) {
            this.zErrors[r * d + cc] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-Z wiersz ${r}: ścieżka do lewej granicy (${leftLen}q)`);
        } else {
          for (let cc = cDef + 1; cc < d; cc++) {
            this.zErrors[r * d + cc] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-Z wiersz ${r}: ścieżka do prawej granicy (${rightLen}q)`);
        }
      } else {
        for (let k = 0; k + 1 < defCols.length; k += 2) {
          const c1 = defCols[k];
          const c2 = defCols[k + 1];
          for (let cc = c1 + 1; cc <= c2; cc++) {
            this.zErrors[r * d + cc] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-Z wiersz ${r}: sparowano syndromy c=${c1}↔${c2}`);
        }
        if (defCols.length % 2 === 1) {
          const cLast = defCols[defCols.length - 1];
          for (let cc = cLast + 1; cc < d; cc++) {
            this.zErrors[r * d + cc] ^= 1;
            fixes++;
          }
          logs.push(`MWPM-Z wiersz ${r}: domknięcie do prawej granicy`);
        }
      }
    }

    const logical = this.hasLogicalError();
    if (logical.failed) {
      this.logicalFailures++;
    } else if (fixes > 0) {
      this.totalCorrected++;
    }
    this.lastDecoderLog = logs.length > 0 ? logs : ['Brak aktywnych syndromów — stan logiczny czysty.'];

    return {
      fixesApplied: fixes,
      logicalError: logical.failed,
      logs: this.lastDecoderLog,
      remainingSyndromes: this.getSyndromes().activeCount
    };
  }
}
