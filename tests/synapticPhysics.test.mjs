// Unit & integration tests for Ekotone Synaptic Physics Engine & Neuro-Voice coupling.
import assert from 'node:assert/strict';
import {
  SynapticPhysicsEngine,
  SYNAPSE_CHANNELS,
  SYNAPSE_PRESETS,
  SYNAPTIC_MIN_WEIGHT,
  SYNAPTIC_MAX_WEIGHT,
  synapticPhysicsEngine,
  mapStimulusToChannel
} from '../src/ai/synapticPhysicsEngine.js';
import { neuroVoiceTelemetry } from '../src/ai/neuroVoiceTelemetry.js';

// 1. Default weights & clamping bounds (0.00..2.00)
const engine = new SynapticPhysicsEngine();
const initialSnap = engine.getSnapshot();
assert.equal(SYNAPSE_CHANNELS.length, 4, 'Expected 4 synaptic physics channels');
for (const ch of SYNAPSE_CHANNELS) {
  assert.equal(initialSnap.weights[ch.id], 1.0, `Default weight for ${ch.id} should be 1.0`);
}
engine.setWeight('wind', 9.5);
assert.equal(engine.weights.wind, SYNAPTIC_MAX_WEIGHT, 'Upper weight bound must clamp at 2.0');
engine.setWeight('touch', -3.0);
assert.equal(engine.weights.touch, SYNAPTIC_MIN_WEIGHT, 'Lower weight bound must clamp at 0.0');
assert.equal(engine.activePresetId, 'custom', 'Manual slider edit should mark preset custom');

// 2. Gravity force clamping (0.5..6.0)
engine.setGravityForce(12.0);
assert.equal(engine.gravityForce, 6.0, 'Gravity upper bound must clamp at 6.0');
engine.setGravityForce(0.1);
assert.equal(engine.gravityForce, 0.5, 'Gravity lower bound must clamp at 0.5');

// 3. Stimulus mapping
assert.equal(mapStimulusToChannel('wave'), 'wind');
assert.equal(mapStimulusToChannel('pet'), 'touch');
assert.equal(mapStimulusToChannel('salto'), 'gravity');
assert.equal(mapStimulusToChannel('gravity'), 'gravity');
assert.equal(mapStimulusToChannel('quantum_collapse'), 'quantum');

// 4. Presets & acoustic modulation shifts
for (const preset of SYNAPSE_PRESETS) {
  assert.equal(engine.applyPreset(preset.id), true, `Preset ${preset.id} must apply`);
  assert.equal(engine.activePresetId, preset.id);
}

engine.applyPreset('wind');
const windMod = engine.computeVoiceModulation();
assert.equal(windMod.dominantChannel, 'wind');

engine.applyPreset('touch');
const touchMod = engine.computeVoiceModulation();
assert.equal(touchMod.dominantChannel, 'touch');

engine.applyPreset('quantum');
const quantumMod = engine.computeVoiceModulation();
assert.equal(quantumMod.dominantChannel, 'quantum');

assert(windMod.sibilanceCrispness > touchMod.sibilanceCrispness, 'Wind preset should boost sibilance crispness over touch');
assert(touchMod.warmthHz > windMod.warmthHz, 'Touch preset should produce warmer formants than wind');
assert(quantumMod.vibratoDepth > touchMod.vibratoDepth, 'Quantum preset should boost vibrato shimmer over touch');

// 5. Hebbian auto-learning: active channel strengthens, inactive gently decays toward 0.25
engine.resetToFactory();
engine.setHebbianEnabled(true);
engine.setLearningRate(0.12);
const beforeWind = engine.weights.wind;
const beforeGravity = engine.weights.gravity;
engine.recordStimulus('wind', 1.2, { silent: true });
engine.recordStimulus('wind', 1.2, { silent: true });
assert(engine.weights.wind > beforeWind, 'Active channel weight must increase under Hebbian learning');
assert(engine.weights.gravity < beforeGravity, 'Inactive channel weight must gently decay toward 0.25');
assert.equal(engine.adaptationCount, 2, 'Adaptation count should increment per Hebbian update');

// Disabling Hebbian keeps weights fixed
engine.setHebbianEnabled(false);
const fixedWind = engine.weights.wind;
const fixedTouch = engine.weights.touch;
engine.recordStimulus('wind', 1.5, { silent: true });
assert.equal(engine.weights.wind, fixedWind, 'Disabled Hebbian must not modify active weight');
assert.equal(engine.weights.touch, fixedTouch, 'Disabled Hebbian must not decay inactive weight');

// 6. FNV-1a JSON export/import roundtrip & corruption rejection
engine.applyPreset('gravity');
engine.setGravityForce(4.2);
const exported = engine.exportProfileJson();
const restored = new SynapticPhysicsEngine();
const okRes = restored.importProfileJson(exported);
assert.equal(okRes.success, true, 'Valid FNV-1a profile JSON must import cleanly');
assert.equal(restored.weights.gravity, 1.9);
assert.equal(restored.gravityForce, 4.2);

const tampered = JSON.parse(exported);
tampered.payload.weights.quantum = 2.0;
const badRes = restored.importProfileJson(JSON.stringify(tampered));
assert.equal(badRes.success, false, 'Tampered checksum JSON must be rejected');

// 7. Integration with neuroVoiceTelemetry: higher synapse weight accelerates phoneme mastery gain
synapticPhysicsEngine.resetToFactory();
neuroVoiceTelemetry.resetToFactory();
synapticPhysicsEngine.setHebbianEnabled(false);
synapticPhysicsEngine.setWeight('quantum', 0.2);
const qLowBefore = neuroVoiceTelemetry.getPhonemeMatrix().find((p) => p.symbol === 'ś')?.mastery ?? 0;
neuroVoiceTelemetry.recordPhysicsStimulus('quantum_collapse', { velocity: 1.4, bitstring: '11' });
const qLowDelta = (neuroVoiceTelemetry.getPhonemeMatrix().find((p) => p.symbol === 'ś')?.mastery ?? 0) - qLowBefore;

neuroVoiceTelemetry.resetToFactory();
synapticPhysicsEngine.setWeight('quantum', 2.0);
const qHighBefore = neuroVoiceTelemetry.getPhonemeMatrix().find((p) => p.symbol === 'ś')?.mastery ?? 0;
neuroVoiceTelemetry.recordPhysicsStimulus('quantum_collapse', { velocity: 1.4, bitstring: '11' });
const qHighDelta = (neuroVoiceTelemetry.getPhonemeMatrix().find((p) => p.symbol === 'ś')?.mastery ?? 0) - qHighBefore;

assert(qHighDelta > qLowDelta, `Higher quantum synapse weight (${qHighDelta}) must boost phoneme learning over low weight (${qLowDelta})`);

// Check gravity stimulus advances plosive/jump telemetry
const hitsBefore = synapticPhysicsEngine.hitCounts.gravity;
neuroVoiceTelemetry.recordPhysicsStimulus('gravity', { velocity: 1.25 });
assert.equal(synapticPhysicsEngine.hitCounts.gravity, hitsBefore + 1, 'Gravity stimulus must increment synaptic gravity hit count');

synapticPhysicsEngine.resetToFactory();
neuroVoiceTelemetry.resetToFactory();

console.log('--- SYNAPTIC PHYSICS & NEURO-VOICE INTEGRATION TESTS PASSED ---');
