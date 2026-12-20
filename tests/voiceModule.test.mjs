import {
  EkotoneVoiceModule,
  computeEkotoneVoiceChecksum,
  SPEECH_LEVELS,
  VOICE_PERSONALITIES,
  SPEECH_QUESTS,
  EKOTONE_VOICE_STORAGE_KEY,
  EKOTONE_VOICE_BACKUP_KEY
} from '../src/ai/ekotoneVoiceModule.js';

console.log('--- Testing EkotoneVoiceModule ---');

// Mock LocalStorage in Node environment
const mockStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => mockStorage.get(k) || null,
  setItem: (k, v) => mockStorage.set(k, String(v)),
  removeItem: (k) => mockStorage.delete(k)
};

const module = new EkotoneVoiceModule();
const snapInit = module.getSnapshot();
console.log('1. Initial State:', { level: snapInit.level, title: snapInit.levelTitle, xp: snapInit.xp, vocab: snapInit.vocabularyCount });

if (snapInit.level !== 1) throw new Error('Expected initial level 1');

// Test interaction recording & XP accumulation
module.recordInteraction('pet', { velocity: 1.5 });
module.recordInteraction('salto', { saltoType: 'frontflip' });
module.recordInteraction('tick', { amount: 5 });

const snapAfter = module.getSnapshot();
console.log('2. After Interactions:', { xp: snapAfter.xp, petCount: snapAfter.stats.petCount, saltoCount: snapAfter.stats.saltoCount });
if (snapAfter.xp <= 0) throw new Error('XP did not increase');
if (snapAfter.stats.petCount !== 1) throw new Error('Pet count mismatch');
if (snapAfter.stats.saltoCount !== 1) throw new Error('Salto count mismatch');

// Test Level Promotion: add enough XP to cross level 2 threshold (151 XP)
module.state.xp = 160;
module.evaluateLevelProgression();
const snapLvl2 = module.getSnapshot();
console.log('3. After Level 2 Promotion:', { level: snapLvl2.level, title: snapLvl2.levelTitle, phrases: snapLvl2.learnedPhrasesCount });
if (snapLvl2.level !== 2) throw new Error('Expected promotion to level 2');

// Test Checksum & Backup Healing
const primaryRaw = mockStorage.get(EKOTONE_VOICE_STORAGE_KEY);
const backupRaw = mockStorage.get(EKOTONE_VOICE_BACKUP_KEY);
if (!primaryRaw || !backupRaw) throw new Error('Storage or backup missing');

// Corrupt primary storage
mockStorage.set(EKOTONE_VOICE_STORAGE_KEY, 'corrupted_json_data');
const healedModule = new EkotoneVoiceModule();
const healedSnap = healedModule.getSnapshot();
console.log('4. Healed from Backup:', { level: healedSnap.level, xp: healedSnap.xp });
if (healedSnap.level !== 2) throw new Error('Auto-healing from backup failed');

// Test Offline Fallback Utterance Generation
const utterancePl = await healedModule.generateSpeechUtterance({ reason: 'zabawa', category: 'pet' });
console.log('5. Generated Utterance PL:', utterancePl);
if (!utterancePl || typeof utterancePl !== 'string') throw new Error('Failed to generate fallback utterance');

// Test 6: Voice Settings & Tuning
healedModule.updateVoiceSettings({ pitch: 1.45, rate: 1.15, volume: 0.85 });
const settings = healedModule.getVoiceSettings();
console.log('6. Voice Settings:', settings);
if (settings.pitch !== 1.45 || settings.rate !== 1.15 || settings.volume !== 0.85) {
  throw new Error('Voice settings update failed');
}

// Test 7: Handle User Speech Input (Speech-to-Text conversation pipeline)
const speechResponse = await healedModule.handleUserSpeechInput('lubię kiedy skaczesz w kosmosie');
console.log('7. User Speech Response:', speechResponse);
if (!speechResponse || typeof speechResponse !== 'string') throw new Error('User speech handling failed');
if (!healedModule.state.vocabulary.includes('skaczesz')) throw new Error('Vocabulary did not learn new word');

// Test 8: Backup Export and Import with Checksum Verification
const exportedJson = healedModule.exportBackupJson();
console.log('8. Exported Backup Length:', exportedJson.length);
if (!exportedJson.includes('checksum')) throw new Error('Backup does not contain checksum');

import { publicReleasePolicy } from '../src/config/publicReleasePolicy.js';
import { t, setLang } from '../src/config/i18n.js';

const freshModule = new EkotoneVoiceModule();
const importRes = freshModule.importBackupJson(exportedJson);
console.log('9. Import Result:', importRes.success, 'Imported Level:', importRes.snapshot?.level);
if (!importRes.success || importRes.snapshot.level !== 2) throw new Error('Import failed');

// Test 10: Public Release Policy default lock verification
if (!publicReleasePolicy.isPublicLockActive()) {
  throw new Error('Public release policy must default to locked for GitHub demo');
}
if (publicReleasePolicy.isFeatureUnlocked('shopWarehouse') || publicReleasePolicy.isFeatureUnlocked('aiTerminalBridge')) {
  throw new Error('Private modules must remain locked in public mode');
}
const c1 = publicReleasePolicy.getCreaturesCount();
const c2 = publicReleasePolicy.toggleCreaturesCount();
if (c1 === c2) throw new Error('1/2 creatures toggle failed');
publicReleasePolicy.setCreaturesCount(c1);

// Test 11: Bilingual PL / EN dictionary completeness for navigation & shortcuts
const requiredKeys = [
  'widerMenuOpen',
  'widerMenuClosed',
  'navShortcuts',
  'mobileVoice',
  'shortcutsTitle',
  'navSpeech',
  'navSalto',
  'navPostcard'
];
for (const k of requiredKeys) {
  const plVal = t(k, 'pl');
  const enVal = t(k, 'en');
  if (!plVal || plVal === k) throw new Error(`Missing PL i18n key: ${k}`);
  if (!enVal || enVal === k) throw new Error(`Missing EN i18n key: ${k}`);
}
setLang('pl');

// Test 12: Voice Personalities & Speech Quests progression + persistence
if (!Array.isArray(VOICE_PERSONALITIES) || VOICE_PERSONALITIES.length !== 3) {
  throw new Error('Expected 3 voice personalities');
}
if (!Array.isArray(SPEECH_QUESTS) || SPEECH_QUESTS.length !== 4) {
  throw new Error('Expected 4 speech quests');
}

const questMod = new EkotoneVoiceModule();
questMod.resetEvolution();
const persCfg = questMod.setPersonality('trickster');
if (persCfg.id !== 'trickster' || questMod.getSnapshot().personality !== 'trickster') {
  throw new Error('Voice personality update failed');
}

// Complete q_salto_air (2 saltos -> +60 XP bonus) and q_duet_spark (1 duet -> +75 XP bonus)
const xpBeforeQuests = questMod.getSnapshot().xp;
questMod.recordInteraction('salto', { saltoType: 'frontflip' });
questMod.recordInteraction('salto', { saltoType: 'corkscrew' });
questMod.recordInteraction('duet');

const snapAfterQuests = questMod.getSnapshot();
const saltoQuest = snapAfterQuests.quests.find((q) => q.id === 'q_salto_air');
const duetQuest = snapAfterQuests.quests.find((q) => q.id === 'q_duet_spark');
if (!saltoQuest?.completed || !duetQuest?.completed) {
  throw new Error('Speech quests did not complete after meeting targets');
}
if (snapAfterQuests.xp < xpBeforeQuests + 18 + 18 + 35 + 60 + 75) {
  throw new Error('Quest bonus XP was not awarded');
}

// Export & restore personality + completed quests
const questBackup = questMod.exportBackupJson();
const restoredQuestMod = new EkotoneVoiceModule();
restoredQuestMod.resetEvolution();
const restoreRes = restoredQuestMod.importBackupJson(questBackup);
if (!restoreRes.success || restoreRes.snapshot.personality !== 'trickster' || restoreRes.snapshot.completedQuestsCount < 2) {
  throw new Error('Backup restore did not preserve personality or completed quests');
}

// Test 13: Full Polish Phonetic Analyzer (diacritics, digraphs, devoicing, syllables, stress)
import {
  analyzePolishWord,
  analyzePolishText,
  estimatePolishProsodyContour,
  POLISH_CURATED_LEXICON
} from '../src/ai/polishPhoneticAnalyzer.js';

const chrzaszcz = analyzePolishWord('chrząszcz');
if (!chrzaszcz.digraphsUsed.includes('ch') || !chrzaszcz.digraphsUsed.includes('rz') || !chrzaszcz.digraphsUsed.includes('sz') || !chrzaszcz.digraphsUsed.includes('cz')) {
  throw new Error(`Expected digraphs ch/rz/sz/cz in chrząszcz, got: ${JSON.stringify(chrzaszcz.digraphsUsed)}`);
}
if (!chrzaszcz.diacriticsUsed.includes('ą')) {
  throw new Error('Expected nasal diacritic ą in chrząszcz');
}
if (chrzaszcz.syllables.length !== 1) {
  throw new Error(`Expected 1 syllable in chrząszcz, got ${chrzaszcz.syllables.length}`);
}

const przygoda = analyzePolishWord('przygoda');
if (!przygoda.phoneticTranscription.includes('ʂ')) {
  throw new Error(`Expected progressive devoicing rz->ʂ after p in przygoda, got ${przygoda.phoneticTranscription}`);
}

const akustyka = analyzePolishWord('akustyka');
if (akustyka.stressedIndex !== 1) {
  throw new Error(`Expected antepenultimate stress index 1 in a-KUS-ty-ka, got ${akustyka.stressedIndex}`);
}

const siano = analyzePolishWord('siano');
if (siano.syllables.length !== 2 || !siano.phoneticTranscription.includes('ɕ')) {
  throw new Error(`Expected 2 syllables and palatal ɕ in siano, got ${JSON.stringify(siano)}`);
}

const questionPlan = analyzePolishText('Czy czujesz gwiezdny rezonans?');
const lastFrame = questionPlan.frames[questionPlan.frames.length - 3];
if (!lastFrame || lastFrame.pitchContourMult <= 1.0) {
  throw new Error('Expected rising pitch contour at the end of a Polish question');
}
const prosodyEst = estimatePolishProsodyContour('Czy słyszysz mój głos?', { pitch: 1.3 });
if (prosodyEst.contour !== 'rising-curiosity') {
  throw new Error(`Expected rising-curiosity contour, got ${prosodyEst.contour}`);
}
if (POLISH_CURATED_LEXICON.length < 25) {
  throw new Error('Expected curated Polish lexicon across 5 levels');
}

// Test 14: Neuro-Synth mode switching, neuro settings, teachPolishWord & multi-turn offline conversation
const neuroMod = new EkotoneVoiceModule();
neuroMod.resetEvolution();
neuroMod.setSynthesisMode('formant');
if (neuroMod.getSynthesisMode() !== 'formant') {
  throw new Error('Failed to switch synthesis mode to formant');
}
const updatedNeuro = neuroMod.updateNeuroSettings({ nasalityGain: 1.35, sibilanceCrispness: 1.25 });
if (updatedNeuro.nasalityGain !== 1.35 || updatedNeuro.sibilanceCrispness !== 1.25) {
  throw new Error('Failed to update neuro settings');
}

const taught = await neuroMod.teachPolishWord({
  word: 'błyskawica',
  partOfSpeech: 'rzeczownik',
  definition: 'Gwałtowne wyładowanie świetlne na niebie.'
});
if (!taught.success || !taught.entry.syllableDisplay.includes('WI')) {
  throw new Error(`Expected paroxytonic stress syllable WI in błyskawica, got ${taught.entry?.syllableDisplay}`);
}
const lexSearch = neuroMod.getUnifiedLexicon({ search: 'błyskawica', category: 'user' });
if (lexSearch.length !== 1 || lexSearch[0].term !== 'błyskawica') {
  throw new Error('Taught custom Polish word not found in unified lexicon search');
}

const chatReply = await neuroMod.sendConversationTurn('Czym jest rezonans w kosmosie?', { speak: false });
if (!chatReply || !chatReply.text || !chatReply.prosodySummary?.contour) {
  throw new Error('Multi-turn conversation failed to generate reply with prosody summary');
}
if (neuroMod.state.chatHistory.length < 2) {
  throw new Error('Chat history did not record user and model turns');
}

// Round-trip backup preserves customDictionary, synthesisMode, neuroSettings
const neuroBackup = neuroMod.exportBackupJson();
const restoredNeuroMod = new EkotoneVoiceModule();
restoredNeuroMod.resetEvolution();
const restoredNeuroRes = restoredNeuroMod.importBackupJson(neuroBackup);
if (
  !restoredNeuroRes.success ||
  restoredNeuroMod.getSynthesisMode() !== 'formant' ||
  restoredNeuroMod.getNeuroSettings().nasalityGain !== 1.35 ||
  restoredNeuroMod.state.customDictionary.length !== 1
) {
  throw new Error('Backup restore did not preserve neuro-voice settings or custom Polish dictionary');
}

console.log('--- ALL EKOTONE VOICE, POLISH PHONETICS, NEURO-SYNTH, LEXICON & I18N TESTS PASSED ---');
