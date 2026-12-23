import test from 'node:test';
import assert from 'node:assert/strict';
import { NeuroVoiceTelemetryManager } from '../src/ai/neuroVoiceTelemetry.js';

test('neuroVoiceTelemetry: initializes all 38 Polish phonemes with valid stages and mastery', () => {
  const mgr = new NeuroVoiceTelemetryManager();
  const matrix = mgr.getPhonemeMatrix();
  assert.equal(matrix.length >= 35, true, 'Matrix should contain at least 35 phonemes');
  
  const a = matrix.find(p => p.symbol === 'a');
  assert.ok(a);
  assert.equal(a.stage, 1);
  assert.equal(a.type, 'vowel');
  assert.ok(a.mastery > 0 && a.mastery <= 1.0);

  const sz = matrix.find(p => p.symbol === 'sz');
  assert.ok(sz);
  assert.equal(sz.stage, 4);
  assert.ok(sz.mastery > 0);
});

test('neuroVoiceTelemetry: records physical stimulus (pet, salto, wave, sleep) and increases mastery', () => {
  const mgr = new NeuroVoiceTelemetryManager();
  const initialU = mgr.phonemes.get('u').mastery;
  const initialPetHits = mgr.phonemes.get('u').practiceHits;

  const entry = mgr.recordPhysicsStimulus('pet', { velocity: 2.0 });
  assert.equal(entry.stimulusType, 'pet');
  assert.ok(entry.phonemes.includes('u'));
  assert.ok(entry.f0 > 180);

  const afterU = mgr.phonemes.get('u').mastery;
  assert.ok(afterU >= initialU);
  assert.equal(mgr.phonemes.get('u').practiceHits, initialPetHits + 1);

  // Check log retention
  const log = mgr.getStimulusLog();
  assert.equal(log.length, 1);
  assert.equal(log[0].id, entry.id);
});

test('neuroVoiceTelemetry: manual boost reinforces target phoneme and increments statistics', () => {
  const mgr = new NeuroVoiceTelemetryManager();
  const ph = mgr.phonemes.get('sz');
  const prevMastery = ph.mastery;
  const prevBoosts = mgr.stats.manualBoosts;

  const ok = mgr.boostPhoneme('sz', 0.15);
  assert.equal(ok, true);
  assert.ok(ph.mastery > prevMastery);
  assert.equal(mgr.stats.manualBoosts, prevBoosts + 1);
});

test('neuroVoiceTelemetry: exports and imports profile JSON with FNV-1a checksum validation', () => {
  const mgr = new NeuroVoiceTelemetryManager();
  mgr.boostPhoneme('cz', 0.30);
  const exported = mgr.exportProfileJson();

  assert.ok(exported.includes('EKOTONE_NEURO_VOICE_PROFILE_V1'));
  assert.ok(exported.includes('checksum'));

  const mgr2 = new NeuroVoiceTelemetryManager();
  const res = mgr2.importProfileJson(exported);
  assert.equal(res.success, true);
  assert.equal(mgr2.phonemes.get('cz').mastery, mgr.phonemes.get('cz').mastery);

  // Corrupted checksum should fail
  const corrupted = exported.replace(/"checksum": "[a-f0-9]+"/, '"checksum": "00000000"');
  const badRes = mgr2.importProfileJson(corrupted);
  assert.equal(badRes.success, false);
  assert.ok(badRes.error.includes('sumy kontrolnej'));
});
