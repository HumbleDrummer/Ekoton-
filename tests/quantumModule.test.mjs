import assert from 'node:assert/strict';
import {
  QuantumStatevector,
  SurfaceCodePatch,
  QUANTUM_PRESET_CIRCUITS
} from '../src/quantum/quantumCoreEngine.js';
import {
  QUANTUM_TECHNOLOGIES,
  QUANTUM_ARCHITECTURE_PRESETS,
  quantumController
} from '../src/quantum/quantumTechCatalog.js';

function runQuantumTests() {
  // 1. Single-qubit superposition & Bloch sphere
  const q1 = new QuantumStatevector(1);
  assert.equal(q1.getBlochVector(0).z, 1, '|0> must sit at north pole +Z');
  q1.applyGate({ gate: 'H', target: 0 });
  const bPlus = q1.getBlochVector(0);
  assert.ok(Math.abs(bPlus.x - 1) < 1e-3, `H|0> must give Bloch x=+1, got ${bPlus.x}`);
  assert.ok(Math.abs(bPlus.p0 - 0.5) < 1e-3 && Math.abs(bPlus.p1 - 0.5) < 1e-3, 'H|0> must have 50/50 probability');

  // 2. Bell pair |Phi+> = (|00> + |11>)/sqrt(2) entanglement entropy = 1.0 ebit
  const qBell = new QuantumStatevector(2);
  qBell.applyGate({ gate: 'H', target: 0 });
  qBell.applyGate({ gate: 'CNOT', control: 0, target: 1 });
  const pBell = qBell.getProbabilities();
  assert.ok(Math.abs(pBell[0] - 0.5) < 1e-6 && Math.abs(pBell[3] - 0.5) < 1e-6, 'Bell pair amplitudes must concentrate on |00> and |11>');
  assert.ok(pBell[1] < 1e-9 && pBell[2] < 1e-9, 'Bell pair |01> and |10> must have zero probability');
  assert.ok(Math.abs(qBell.getEntanglementEntropy(0) - 1.0) < 1e-3, 'Bell pair entanglement entropy must equal 1.0 ebit');

  // 3. Measurement wavefunction collapse
  const collapsed = qBell.measureAll(() => 0.1, true);
  assert.equal(collapsed.bitstring, '00');
  const postProbs = qBell.getProbabilities();
  assert.ok(Math.abs(postProbs[0] - 1.0) < 1e-9 && postProbs[3] < 1e-9, 'Measurement collapse must project amplitudes');

  // 4. Grover Search preset amplifying |101> (index 5)
  const grover = QUANTUM_PRESET_CIRCUITS.find((p) => p.id === 'grover');
  assert.ok(grover, 'Grover preset must exist');
  const qGrover = new QuantumStatevector(grover.numQubits);
  grover.gates.forEach((op) => qGrover.applyGate(op));
  const pGrover = qGrover.getProbabilities();
  assert.ok(pGrover[5] > 0.75, `Grover 3Q search must amplify |101> > 75%, got ${(pGrover[5] * 100).toFixed(1)}%`);

  // 5. 6-qubit Hard Master circuit preset exercises C^64 state space
  const hm = QUANTUM_PRESET_CIRCUITS.find((p) => p.id === 'hardmaster');
  assert.ok(hm && hm.numQubits === 6, 'Hard Master preset must allocate 6 qubits');
  const q6 = new QuantumStatevector(6);
  hm.gates.forEach((op) => q6.applyGate(op));
  assert.equal(q6.dim, 64, '6 qubits must produce 64 basis amplitudes');

  // 6. Surface Code Patch (d = 5) single X & Z fault injection + MWPM recovery
  const patch = new SurfaceCodePatch(5);
  patch.injectError(2, 2, 'X');
  patch.injectError(1, 3, 'Z');
  const synBefore = patch.getSyndromes();
  assert.ok(synBefore.activeCount > 0, 'Injected errors must trigger stabilizer syndromes');
  const decodeRes = patch.runMwpmDecoder();
  assert.equal(decodeRes.remainingSyndromes, 0, 'MWPM decoder must clear all syndromes');
  assert.equal(decodeRes.logicalError, false, 'MWPM must recover isolated interior faults without logical error');

  // 7. Catalog completeness: 5 Core Pillars + 20 Frontier Future Technologies = 25 total
  assert.equal(QUANTUM_TECHNOLOGIES.length, 25, 'Catalog must define 25 technologies total');
  const pillars = QUANTUM_TECHNOLOGIES.filter((t) => t.tier === 'pillar');
  const frontiers = QUANTUM_TECHNOLOGIES.filter((t) => t.tier === 'frontier');
  assert.equal(pillars.length, 5, 'Catalog must include 5 core hardware pillars');
  assert.equal(frontiers.length, 20, 'Catalog must include 20 frontier non-existent future technologies');

  // 8. Controller hardware telemetry & Activate All 25 comparison
  quantumController.applyArchitecturePreset('baseline_15mk');
  const baseHw = quantumController.computeHardwareTelemetry();
  quantumController.activateAllTechnologies();
  const maxHw = quantumController.computeHardwareTelemetry();
  assert.equal(maxHw.activeCount, 25, 'activateAllTechnologies must enable all 25 technologies');
  assert.ok(maxHw.t2Us > baseHw.t2Us * 5, 'Full 25-tech stack must dramatically boost T2 coherence');
  assert.ok(maxHw.logicalErrorRate < baseHw.logicalErrorRate * 0.01, 'Full 25-tech stack must suppress logical error rate');
  assert.ok(maxHw.coolingMarginUw > 0, 'Full 25-tech cryogenic stack must retain positive cooling margin');

  // 9. Continuous Fur Superposition & Bell Entanglement Simulation Engine
  const bellStart = quantumController.startFurSimulation({ regime: 'bell_entanglement', rabiFreqHz: 0.8, autoRecohere: true });
  assert.equal(bellStart.active, true, 'Fur simulation must be active after startFurSimulation');
  assert.equal(bellStart.running, true, 'Fur simulation must start running');
  assert.ok(bellStart.entanglement > 0.85, `Bell fur sim must maintain high entanglement, got ${bellStart.entanglement}`);
  assert.ok(bellStart.chshS > 2.2, `25-tech Bell fur sim must violate classical CHSH bound 2.0, got ${bellStart.chshS}`);

  const phase0 = bellStart.phaseRad;
  for (let i = 0; i < 20; i++) {
    quantumController.stepFurSimulation(0.03);
  }
  const bellAfter = quantumController.getFurSimSnapshot();
  assert.ok(bellAfter.phaseRad !== phase0, 'Continuous stepFurSimulation must evolve quantum phase');
  const normSum = Array.from(quantumController.statevector.getProbabilities()).reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(normSum - 1.0) < 1e-6, `Statevector must stay normalized, got ${normSum}`);

  // Correlated Bell measurement collapse (must yield 00 or 11)
  const colRes = quantumController.triggerFurCollapse({ source: 'Ekotone', rng: () => 0.9 });
  assert.ok(colRes.bitstring === '00' || colRes.bitstring === '11', `Bell pair collapse must be correlated 00 or 11, got ${colRes.bitstring}`);
  assert.equal(quantumController.getFurSimSnapshot().collapsed, true, 'Collapsed flag must turn true');
  assert.equal(quantumController.getFurSimSnapshot().collapsePulse, 1.0, 'Collapse pulse must peak at 1.0');

  // Auto-recoherence after delay
  for (let i = 0; i < 60; i++) {
    quantumController.stepFurSimulation(0.045);
  }
  assert.equal(quantumController.getFurSimSnapshot().collapsed, false, 'Auto-recoherence must restore coherent evolution');

  // Rabi superposition regime is separable (low entanglement, CHSH <= 2.0)
  quantumController.setFurSimRegime('rabi_superposition');
  quantumController.stepFurSimulation(0.2);
  const rabiSnap = quantumController.getFurSimSnapshot();
  assert.ok(rabiSnap.entanglement < 0.02, `Product Rabi superposition must have ~0 entanglement, got ${rabiSnap.entanglement}`);
  assert.ok(rabiSnap.chshS <= 2.005, `Separable state must respect classical CHSH bound 2.0, got ${rabiSnap.chshS}`);

  // GHZ 4Q wave regime uses 4 qubits
  quantumController.setFurSimRegime('ghz_wave');
  assert.equal(quantumController.statevector.numQubits, 4, 'GHZ wave regime must allocate 4 qubits');

  // Decoherence sweep reduces coherence & CHSH when sweeping noise rises
  quantumController.setFurSimRegime('decoherence_sweep');
  let minChsh = 3.0;
  for (let i = 0; i < 120; i++) {
    quantumController.stepFurSimulation(0.03);
    minChsh = Math.min(minChsh, quantumController.getFurSimSnapshot().chshS);
  }
  assert.ok(minChsh < 1.85, `Decoherence sweep must pull CHSH below classical 2.0 bound, minChsh=${minChsh}`);

  quantumController.stopFurSimulation();
  assert.equal(quantumController.isFurSimulationActive(), false, 'stopFurSimulation must deactivate simulation');

  console.log('--- ALL QUANTUM ENGINE, 25-TECH & LIVE FUR SIM TESTS PASSED ---');
}

runQuantumTests();
