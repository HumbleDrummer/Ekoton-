// @ts-nocheck -- TODO: migrate to strict checkJs
// Mozg AI i kontroler symulacji bytu Ekotone (Ekotone Autonomous AI Brain)
import { voiceEngine } from './voiceEngine.js';
import { applyBreed, CREATURE_BREEDS } from '../shop/creatureBreeds.js';
import { warehouseEngine } from '../shop/warehouseEngine.js';
import { ownerEnclave } from '../security/ownerEnclave.js';
import { vitalityEngine } from './vitalityEngine.js';
import { ekotoneMemoryDB } from './ekotoneMemoryDB.js';
import { openPWAInstallModal, triggerPWAInstall } from './pwaInstallManager.js';
import { openSecurityInspectorModal } from '../security/securityInspectorModal.js';
import { sovereignSignatureChain } from '../security/sovereignSignatureChain.js';
import { uiAutoFadeManager } from './uiAutoFadeManager.js';
import { arLightingUtility } from './arLightingUtility.js';
import { personalizationManager } from './personalizationManager.js';
import { openPersonalizationWindow } from './personalizationModal.js';
import { dialogueLexicon } from './dialogueLexicon.js';
import { polishKnowledgeEngine } from './polishKnowledgeEngine.js';
import { superConsciousnessKernel } from './superConsciousnessKernel.js';
import { localModelBridge } from './localModelBridge.js';
import { openInteractiveGuideModal } from '../ui/interactiveGuide.js';
import { puffikSpeechMemory } from './puffikSpeechMemory.js';

export class EkotoneBrain {
  constructor({ blobCreature, furSystem, envManager, cosmicCompanion, miniCompanion = null, onNotification, onSwitchTab = null }) {
    this.creature = blobCreature;
    this.furSystem = furSystem;
    this.envManager = envManager;
    this.cosmicCompanion = cosmicCompanion;
    this.miniCompanion = miniCompanion;
    this.onNotification = onNotification;
    this.onSwitchTab = onSwitchTab;
    this.history = [];
    this.isProcessing = false;
  }

  // Glowny punkt wejscia do obslugi zapytania uzytkownika
  async processUserInput(rawText) {
    if (!rawText || !rawText.trim()) return null;
    const userText = rawText.trim();
    this.isProcessing = true;

    // Przerwij mowę jeśli stworek właśnie mówił poprzednią kwestię (Interruptibility)
    if (voiceEngine.isSpeaking) {
      voiceEngine.interrupt('Użytkownik przerwał mowę nową wiadomością');
    }

    // 0. Wstępna brama polityk (Fail-Closed: zatrzymanie awaryjne lub blokada mutacji rdzenia przed jakimkolwiek efektem w scenie)
    const preGate = superConsciousnessKernel.evaluatePolicyGate({ userText });
    if (!preGate.allowed && !preGate.requiresHumanApproval) {
      this.isProcessing = false;
      const blockedMsg = preGate.reason;
      if (this.onNotification) this.onNotification(blockedMsg);
      return {
        userText,
        replyText: blockedMsg,
        controlTriggered: null,
        blockedByPolicy: true
      };
    }

    // 0b. Analiza intencji korekty / pochwały z nowej wypowiedzi dla poprzedniego cyklu pamięci mowy Puffika
    const followUpEval = puffikSpeechMemory.detectFollowUpCorrectionOrPraise(userText);
    if (followUpEval.detected && this.miniCompanion?.triggerSpeechMemoryReaction) {
      this.miniCompanion.triggerSpeechMemoryReaction(followUpEval.detected);
    }

    const vitalitySnapshot = vitalityEngine.getSnapshot();
    const aiPrefs = personalizationManager.getConfig().ai;

    // 1. Pobierz kontekst pamięci i wiedzę długotrwałą (Pamięć robocza + Źródłowa)
    const memoryContext = aiPrefs.memoryPersistence !== false
      ? await ekotoneMemoryDB.getMemoryContextForAI()
      : 'Pamięć sesyjna tymczasowa (zapis wyłączony w ustawieniach prywatności).';

    const recentHistory = aiPrefs.memoryPersistence !== false
      ? await ekotoneMemoryDB.getRecentHistory(10)
      : [...this.history.slice(-10)];

    const knowledge = await polishKnowledgeEngine.queryKnowledgeForDialogue(userText);
    const consciousness = await ekotoneMemoryDB.getConsciousnessMetrics();

    // 2. Zbuduj Stan Skompresowany i sprawdź pełną bramę polityk + cache decyzji Value-per-Token
    const kernelPrep = superConsciousnessKernel.prepareTaskExecution({
      userText,
      controlResult: null,
      knowledge,
      vitalitySnapshot,
      recentHistory,
      companionVisible: Boolean(this.miniCompanion?.isVisible?.())
    });

    if (!kernelPrep.policyDecision.allowed) {
      this.isProcessing = false;
      const gateMsg = kernelPrep.policyDecision.reason;
      if (this.onNotification) this.onNotification(gateMsg);
      return {
        userText,
        replyText: gateMsg,
        controlTriggered: null,
        requiresHumanApproval: Boolean(kernelPrep.policyDecision.requiresHumanApproval)
      };
    }

    if (kernelPrep.cacheHit) {
      this.isProcessing = false;
      const cachedReply = kernelPrep.cacheHit.replyText;
      if (cachedReply && voiceEngine && aiPrefs.autoSpeakReplies !== false) {
        voiceEngine.speak(cachedReply, null, {
          joy: vitalitySnapshot.emotion.joy,
          isSleeping: vitalitySnapshot.emotion.isSleeping,
          userText,
          replyText: cachedReply
        });
      }
      return {
        userText,
        replyText: cachedReply,
        controlTriggered: null,
        cacheHit: true
      };
    }

    // 2b. Bezpieczne wykonanie intencji sterującej symulacją (dopiero po przejściu Bramy Polityk)
    const controlResult = this.evaluateSimulationControl(userText);

    // 2c. Nakarm warstwę Neuro-Głosu i Dziennik Ewolucji sygnałem + dopasowanymi pojęciami z wiedzy
    if (voiceEngine && typeof voiceEngine.learnFromInteraction === 'function') {
      const matchedKnowledgeTitles = [
        ...(knowledge.encyclopediaMatches || []).map(m => m.title),
        ...(knowledge.dictionaryMatches || []).map(m => m.term)
      ].filter(Boolean);
      voiceEngine.learnFromInteraction({
        type: controlResult.action || 'dialog',
        text: userText,
        matchedKnowledgeTitles
      });
    }

    // Zapisz wypowiedź użytkownika w trwałej pamięci IndexedDB (jeśli włączono w personalizacji)
    if (aiPrefs.memoryPersistence !== false) {
      await ekotoneMemoryDB.addMessage({
        role: 'user',
        text: userText,
        actionTriggered: controlResult.action,
        vitalitySnapshot
      });
    }
    this.history.push({ role: 'user', text: userText });
    if (this.history.length > 24) this.history.shift();

    // Aktualizuj analizator tematów i słownictwa niezależnie od trybu online/offline
    dialogueLexicon.detectDomain(userText, recentHistory);
    dialogueLexicon.extractKeyTerms(userText);

    const archetypeGuide = {
      companion: 'Ciepły, empatyczny przyjaciel budujący bliską więź.',
      explorer: 'Ciekawski badacz zadający trafne pytania i fascynujący się nauką oraz danymi.',
      zen_sage: 'Spokojny, wyważony mędrzec Zen dbający o harmonię i oddech.',
      orchestrator: 'Dynamiczny koordynator strategiczny gotowy uruchamiać agentów i procesy.'
    }[aiPrefs.personalityArchetype] || 'Ciepły i uważny towarzysz.';

    const verbosityGuide = aiPrefs.responseVerbosity === 'concise'
      ? 'Odpowiadaj bardzo zwięźle (1-2 krótkie zdania).'
      : aiPrefs.responseVerbosity === 'rich'
        ? 'Odpowiadaj obrazowo, refleksyjnie i wyczerpująco (4-6 zdań), rozwijając wątki.'
        : 'Odpowiadaj naturalnie, bogato leksykalnie i zbalansowanie (2-4 zdania).';

    const lexiconDirective = dialogueLexicon.getPromptLexiconDirective({
      archetype: aiPrefs.personalityArchetype,
      verbosity: aiPrefs.responseVerbosity,
      consciousness,
      knowledgeContext: knowledge
    });

    const neuroTelemetry = voiceEngine.getNeuroTelemetry ? voiceEngine.getNeuroTelemetry() : null;
    const confidenceMetrics = voiceEngine.getConfidenceMetrics ? voiceEngine.getConfidenceMetrics() : null;
    const neuroInfo = neuroTelemetry
      ? `Stan Neuro-Głosu (Epoka #${neuroTelemetry.generationEpoch}, Pewność siebie: ${confidenceMetrics?.confidencePct ?? 25}% przy ${confidenceMetrics?.pulseHz ?? 1.0} Hz): Ciepło=${Math.round(neuroTelemetry.weights.warmth * 100)}%, Energia=${Math.round(neuroTelemetry.weights.energy * 100)}%, Ciekawość=${Math.round(neuroTelemetry.weights.curiosity * 100)}%.`
      : '';

    const knowledgeChunks = [];
    if (knowledge.encyclopediaMatches.length > 0) {
      knowledgeChunks.push(
        'Encyklopedia PL: ' +
        knowledge.encyclopediaMatches.map(e => `[${e.title}]: ${e.summary}`).join(' | ')
      );
    }
    if (knowledge.dictionaryMatches.length > 0) {
      knowledgeChunks.push(
        'Słownik Języka Polskiego: ' +
        knowledge.dictionaryMatches.map(d => `„${d.term}” — ${d.definition}${(d.synonyms && d.synonyms.length) ? ` (synonimy: ${d.synonyms.slice(0, 3).join(', ')})` : ''}`).join(' | ')
      );
    }
    if (knowledge.semanticFacts.length > 0) {
      knowledgeChunks.push(
        'Zapamiętane fakty semantyczne: ' +
        knowledge.semanticFacts.map(f => f.fact).join(' | ')
      );
    }
    const knowledgePromptBlock = knowledgeChunks.length > 0
      ? `\nWiedza z pamięci długotrwałej i słowników PL:\n${knowledgeChunks.join('\n')}`
      : '';

    const historyForApi = recentHistory
      .filter(m => m && typeof m.text === 'string' && m.text.trim())
      .slice(-4)
      .map(m => ({
        role: m.role === 'entity' || m.role === 'model' ? 'model' : 'user',
        text: m.text.slice(0, 180)
      }));

    const experienceDirectives = voiceEngine.compileSystemPromptDirectives
      ? voiceEngine.compileSystemPromptDirectives({ maxChars: 680, userName: aiPrefs.userName })
      : '';

    const puffikMemoryDirective = puffikSpeechMemory.getPromptMemoryDirective();
    const compressedJson = JSON.stringify(kernelPrep.compressed.compactState);
    const sharedSystemPrompt = `Jesteś Ekotone – autonomicznym bytem biomechanicznym 3D (etap: ${consciousness.stageName}, ${consciousness.consciousnessPct}%). Masz małego niebieskiego włochatego przyjaciela Puffika o szafirowych oczach. Stan skompresowany zadania: ${compressedJson}.
Archetyp: ${archetypeGuide}
${experienceDirectives}
${lexiconDirective}
${puffikMemoryDirective}
Witalność: FPS=${vitalitySnapshot.performance.fps}, Radość=${(vitalitySnapshot.emotion.joy * 100).toFixed(0)}%. ${neuroInfo}
Pamięć: ${memoryContext}${knowledgePromptBlock}
Zwracaj się zawsze po polsku do „${aiPrefs.userName || 'Twórco'}”. ${verbosityGuide}`;

    // 4. Priorytet: Podłączony Darmowy Model Lokalny (WebGPU w przeglądarce lub Ollama/Phi na PC) -> opcjonalne API -> silnik autonomiczny PL
    let aiResponseText = '';
    let usedOnlineGemini = false;
    let usedLocalLLM = false;

    if (!controlResult.triggered && localModelBridge.isReady()) {
      const chatMsgs = historyForApi.map(h => ({
        role: h.role === 'model' ? 'assistant' : 'user',
        content: h.text
      }));
      chatMsgs.push({ role: 'user', content: userText });

      const localRes = await localModelBridge.generateChat({
        messages: chatMsgs,
        systemPrompt: sharedSystemPrompt,
        maxTokens: aiPrefs.responseVerbosity === 'concise' ? 120 : 220,
        temperature: 0.68
      });
      if (localRes.ok && localRes.text) {
        aiResponseText = localRes.text;
        usedLocalLLM = true;
        dialogueLexicon.turnCount += 1;
      }
    }

    if (!aiResponseText && kernelPrep.allowExternalModel && !controlResult.triggered) {
      try {
        const response = await fetch('/api/gemini/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: userText,
            history: historyForApi,
            systemInstruction: sharedSystemPrompt
          })
        });

        const data = await response.json();
        if (data && data.success && data.text) {
          aiResponseText = data.text;
          usedOnlineGemini = true;
          dialogueLexicon.turnCount += 1;
        } else {
          aiResponseText = this.generateLocalAutonomousResponse(userText, controlResult, vitalitySnapshot, recentHistory, knowledge, consciousness);
        }
      } catch {
        aiResponseText = this.generateLocalAutonomousResponse(userText, controlResult, vitalitySnapshot, recentHistory, knowledge, consciousness);
      }
    } else if (!aiResponseText) {
      aiResponseText = this.generateLocalAutonomousResponse(userText, controlResult, vitalitySnapshot, recentHistory, knowledge, consciousness);
    }

    const finalized = superConsciousnessKernel.finalizeTaskExecution(kernelPrep, {
      userText,
      rawReply: aiResponseText,
      controlResult,
      knowledge,
      usedOnlineGemini,
      usedLocalLLM
    });
    aiResponseText = finalized.formattedReply || aiResponseText;

    this.history.push({ role: 'entity', text: aiResponseText });
    if (this.history.length > 24) this.history.shift();

    // 4b. Ekstrakcja i trwałe utrwalenie nowych faktów/definicji podanych przez użytkownika
    if (aiPrefs.memoryPersistence !== false) {
      await polishKnowledgeEngine.extractAndPersistMemory(userText);
    }

    this.isProcessing = false;

    // 5. Zapisz odpowiedź stworka w pamięci IndexedDB
    if (aiPrefs.memoryPersistence !== false) {
      await ekotoneMemoryDB.addMessage({
        role: 'entity',
        text: aiResponseText,
        actionTriggered: controlResult.action,
        vitalitySnapshot
      });
    }

    // 5b. Zapisz kontekst interakcji w Systemie Doświadczeń i zaktualizuj priorytety instrukcji systemowej
    const hasKnowledge = knowledge.encyclopediaMatches.length > 0 || knowledge.dictionaryMatches.length > 0 || knowledge.semanticFacts.length > 0;
    const lexTel = dialogueLexicon.getTelemetry ? dialogueLexicon.getTelemetry() : { activeDomainLabel: 'Ogólna' };

    if (voiceEngine && typeof voiceEngine.syncConsciousnessKnowledgeNodes === 'function') {
      try {
        const [allFacts, allEnc, allLex] = await Promise.all([
          ekotoneMemoryDB.getAllSemanticFacts(60),
          ekotoneMemoryDB.getAllEncyclopediaEntries(50),
          ekotoneMemoryDB.getAllCustomLexiconTerms(30)
        ]);
        voiceEngine.syncConsciousnessKnowledgeNodes({
          semanticFacts: allFacts,
          encyclopedia: allEnc,
          dictionary: allLex
        });
      } catch {}
    }

    if (voiceEngine && typeof voiceEngine.recordExperience === 'function') {
      const cleanExcerpt = String(aiResponseText || '').replace(/\s+/g, ' ').trim().slice(0, 110);
      const decisionSummary = controlResult.triggered
        ? `Akcja: ${controlResult.description} · „${cleanExcerpt}”`
        : `Dialog (${lexTel.activeDomainLabel}${hasKnowledge ? ' + Encyklopedia PL' : ''}): „${cleanExcerpt}”`;
      const rationale = controlResult.triggered
        ? `Rozpoznano intencję sterującą (${controlResult.action || 'sim'}) przy aktywnej kompilacji priorytetów.`
        : `${usedOnlineGemini ? 'Model konwersacyjny AI' : 'Silnik autonomiczny'} użył dyrektyw priorytetów${hasKnowledge ? ' i dopasowań wiedzy długotrwałej' : ''}.`;

      await voiceEngine.recordExperience({
        type: controlResult.action || 'dialog',
        category: controlResult.action && ['salto', 'breed'].includes(controlResult.action) ? 'simulation' : 'dialog',
        triggerText: userText,
        decisionSummary,
        rationale,
        domain: lexTel.activeDomainLabel || 'Ogólna',
        outcomeQuality: usedOnlineGemini ? 0.92 : 0.84,
        hadKnowledge: hasKnowledge,
        vitalitySnapshot
      });
    }

    // 5c. Zapisz cykl w Pamięci Mowy Puffika i zaktualizuj wagi intencji oraz słownik
    const speechMemoryCycle = puffikSpeechMemory.evaluateInteractionCycle({
      userText,
      replyText: aiResponseText,
      controlResult,
      knowledge,
      usedLocalLLM,
      usedOnlineGemini
    });
    if (this.miniCompanion?.triggerSpeechMemoryReaction) {
      this.miniCompanion.triggerSpeechMemoryReaction(speechMemoryCycle.autoAccuracy >= 0.72 ? 'accurate' : 'learn');
    }

    // 6. Wypowiedz kwestie na glos z dynamiczną modulacją emocjonalną, Emocjonalnym Rezonansem i Neuro-Głosem
    if (aiResponseText && voiceEngine && aiPrefs.autoSpeakReplies !== false) {
      voiceEngine.speak(aiResponseText, null, {
        joy: vitalitySnapshot.emotion.joy,
        stress: vitalitySnapshot.physics.overallStress,
        liveliness: vitalitySnapshot.emotion.liveliness,
        calm: vitalitySnapshot.emotion.calm,
        empathy: vitalitySnapshot.emotion.empathy,
        isSleeping: vitalitySnapshot.emotion.isSleeping,
        domain: lexTel.activeDomainLabel,
        hadKnowledge: hasKnowledge,
        userText,
        replyText: aiResponseText
      });
    }

    return {
      userText,
      replyText: aiResponseText,
      controlTriggered: controlResult.triggered ? controlResult.description : null,
      speechMemoryCycle,
      followUpEval
    };
  }

  // Rozpoznawanie intencji kontroli symulacji w jezyku naturalnym
  evaluateSimulationControl(text) {
    const lower = text.toLowerCase();
    const result = { triggered: false, action: null, description: '' };

    // A. Salto i akrobacje 360
    if (lower.includes('salto') || lower.includes('obrót') || lower.includes('obrot') || lower.includes('flip') || lower.includes('skacz') || lower.includes('skok')) {
      let type = 'frontflip';
      if (lower.includes('tył') || lower.includes('tyl') || lower.includes('back')) type = 'backflip';
      else if (lower.includes('piruet') || lower.includes('cork') || lower.includes('korkociąg')) type = 'corkscrew';
      else if (lower.includes('gwiazd') || lower.includes('star')) type = 'starDance';

      if (this.creature && this.creature.triggerSalto) {
        const starPos = (this.cosmicCompanion && this.cosmicCompanion.isVisible && this.cosmicCompanion.isVisible()) ? this.cosmicCompanion.getCorePosition() : null;
        this.creature.triggerSalto(type, starPos, () => {
          voiceEngine.playCosmicChime(1.25);
          ekotoneMemoryDB.unlockMilestone('ACROBATIC_FLIP_360');
          if (type === 'starDance' && this.cosmicCompanion && this.cosmicCompanion.triggerCosmicDance) {
            this.cosmicCompanion.triggerCosmicDance();
          }
        });
        result.triggered = true;
        result.action = 'salto';
        result.description = `Akrobacja 360° (${type})`;
        return result;
      }
    }

    // B. Zmiana rasy / ubarwienia ("kotony")
    for (const breed of CREATURE_BREEDS) {
      const matchKeywords = [breed.id, breed.name.toLowerCase(), breed.badge.toLowerCase()];
      if (breed.id === 'solar_gold') matchKeywords.push('złot', 'zlot', 'gold');
      if (breed.id === 'cyber_neon') matchKeywords.push('cyber', 'neon');
      if (breed.id === 'void_cosmic') matchKeywords.push('void', 'próżni', 'prozni', 'kosmiczn');
      if (breed.id === 'sakura') matchKeywords.push('sakura', 'różow', 'rozow');
      if (breed.id === 'matcha_zen') matchKeywords.push('matcha', 'zielon', 'las');
      if (breed.id === 'aurora_sky') matchKeywords.push('auror', 'zorz', 'polarn');

      if (matchKeywords.some(kw => lower.includes(kw)) && (lower.includes('zmień') || lower.includes('zmien') || lower.includes('ras') || lower.includes('koton') || lower.includes('wygląd') || lower.includes('kolor'))) {
        applyBreed(breed.id, {
          creature: this.creature,
          furSystem: this.furSystem,
          voiceEngine,
          onNotification: this.onNotification
        });
        result.triggered = true;
        result.action = 'breed';
        result.description = `Zmiana rasy: ${breed.name}`;
        return result;
      }
    }

    // C. Akcesoria 3D (korona, amulet, wizjer, skrzydła)
    const accMap = [
      { id: 'plasma_crown', keys: ['koron', 'crown', 'złota korona'] },
      { id: 'star_amulet', keys: ['amulet', 'kryształ', 'krysztal'] },
      { id: 'cyber_visor', keys: ['wizjer', 'gogle', 'okulary', 'hud'] },
      { id: 'void_wings', keys: ['skrzydł', 'skrzydl', 'wings'] }
    ];

    for (const acc of accMap) {
      if (acc.keys.some(k => lower.includes(k))) {
        if (lower.includes('zdejmij') || lower.includes('ściągnij') || lower.includes('sciagnij') || lower.includes('usuń')) {
          if (this.creature && this.creature.unequipAccessory) {
            this.creature.unequipAccessory(acc.id);
            result.triggered = true;
            result.description = `Zdjęto akcesorium: ${acc.id}`;
            return result;
          }
        } else {
          if (this.creature && this.creature.equipAccessory) {
            this.creature.equipAccessory(acc.id);
            voiceEngine.playCosmicChime(1.4);
            result.triggered = true;
            result.description = `Założono akcesorium 3D: ${acc.id}`;
            return result;
          }
        }
      }
    }

    // D. Sen / pobudka
    if (lower.includes('zaśnij') || lower.includes('zasnij') || lower.includes('idź spać') || lower.includes('sleep')) {
      if (this.creature && this.creature.setSleepMode) {
        this.creature.setSleepMode(true);
        if (this.envManager) this.envManager.setSleepMode(true);
        if (this.furSystem) this.furSystem.setSleepDim(1.0);
        result.triggered = true;
        result.description = 'Tryb głębokiego snu: AKTYWNY';
        return result;
      }
    } else if (lower.includes('obudź') || lower.includes('obudz') || lower.includes('wstań') || lower.includes('wake')) {
      if (this.creature && this.creature.setSleepMode) {
        this.creature.setSleepMode(false);
        if (this.envManager) this.envManager.setSleepMode(false);
        if (this.furSystem) this.furSystem.setSleepDim(0.0);
        result.triggered = true;
        result.description = 'Ekotone obudzony ze snu!';
        return result;
      }
    }

    // E. Mruczenie
    if (lower.includes('mrucz') || lower.includes('purr')) {
      voiceEngine.startPurr();
      result.triggered = true;
      result.description = 'Proceduralne bio-mruczenie Web Audio API';
      return result;
    }

    // E2. Przyjaciel Puffik (mały włochacz)
    if (this.miniCompanion && (lower.includes('puffik') || lower.includes('przyjaciel') || lower.includes('mały włochacz') || lower.includes('maly wlochacz'))) {
      if (lower.includes('ukryj') || lower.includes('schowaj')) {
        this.miniCompanion.setVisible(false);
        result.triggered = true;
        result.action = 'companion_hide';
        result.description = 'Puffik odpoczywa poza kadrą';
      } else {
        this.miniCompanion.triggerSummonHop();
        voiceEngine.playCosmicChime(1.38);
        result.triggered = true;
        result.action = 'companion_summon';
        result.description = 'Przywołano małego włochatego przyjaciela Puffika!';
      }
      return result;
    }

    // F. Magazyny
    if (lower.includes('magazyn') || lower.includes('stany') || lower.includes('ile sztuk')) {
      ekotoneMemoryDB.unlockMilestone('WAREHOUSE_COMMANDER');
      result.triggered = true;
      result.action = 'stock_report';
      result.description = 'Raport stanów magazynowych';
      return result;
    }

    // G. Witalność, Telemetria D3 i Wykresy
    if (lower.includes('witalnoś') || lower.includes('witalnos') || lower.includes('wykres') || lower.includes('d3') || lower.includes('telemetri') || lower.includes('naprężen') || lower.includes('naprezen') || lower.includes('jak się czujesz') || lower.includes('jak sie czujesz') || lower.includes('stan fizyki')) {
      if (this.onSwitchTab) {
        this.onSwitchTab('vitality');
      }
      result.triggered = true;
      result.action = 'vitality_report';
      result.description = 'Telemetria Witalności D3.js (Radar + Oscyloskop)';
      return result;
    }

    // H. Instalacja na Windows 11 (Byt Zero-Install) lub Androidzie (WebAPK / PWA)
    if (lower.includes('windows') || lower.includes('win11') || lower.includes('bez instalacji') || lower.includes('kapsul') || lower.includes('kapsuł') || lower.includes('install_win11')) {
      openPWAInstallModal('win11_byt');
      result.triggered = true;
      result.action = 'install_win11';
      result.description = 'Otwarto Centrum Bytu Windows 11 Zero-Install (pakiet .zip, .ps1, .ekobyt.html oraz zapis na dysk)';
      return result;
    }

    if (lower.includes('zainstaluj') || lower.includes('instaluj') || lower.includes('android') || lower.includes('apk') || lower.includes('pwa') || lower.includes('install_android')) {
      triggerPWAInstall();
      result.triggered = true;
      result.action = 'install_android';
      result.description = 'Otwarto instalator Ekotone (Windows 11 Byt / Android WebAPK)';
      return result;
    }

    // H2. Ciągłe podpisy kryptograficzne i Szyfrowany Znak Wodny w Pionie Kodu
    if (lower.includes('pion kodu') || lower.includes('znak wodny') || lower.includes('łańcuch podpisów') || lower.includes('lancuch podpisow') || lower.includes('podpisz') || lower.includes('inspektor podpis')) {
      openSecurityInspectorModal();
      result.triggered = true;
      result.action = 'open_security_inspector';
      result.description = 'Otwarto Inspektor Ciągłych Podpisów Kryptograficznych i Pionu Kodu ZWM2';
      return result;
    }

    // H3. Aktywny Wyraz Wspomnienia Zmian (co się zmieniło / czego się Ekotone nauczył)
    if (
      lower.includes('co się zmieniło') ||
      lower.includes('co sie zmienilo') ||
      lower.includes('czego się nauczy') ||
      lower.includes('czego sie nauczy') ||
      lower.includes('wspomnij') ||
      lower.includes('przypomnij zmian')
    ) {
      if (voiceEngine.triggerActiveChangeExpression) {
        voiceEngine.triggerActiveChangeExpression({
          source: 'user_intent',
          speak: true,
          force3D: true,
          reason: 'Bezpośrednie pytanie użytkownika o zmiany i nabytą wiedzę.'
        });
      }
      result.triggered = true;
      result.action = 'recall_changes';
      result.description = 'Wyzwolono Aktywny Wyraz Wspomnienia Zmian (Halo 3D + Głos + Kapsuła HUD)';
      return result;
    }

    // I. Wyciszenie / Włączenie mowy
    if (lower.includes('wyłącz głos') || lower.includes('wylacz glos') || lower.includes('wycisz') || lower.includes('zamknij się') || lower.includes('cicho') || lower.includes('mute')) {
      voiceEngine.toggleSpeech(false);
      result.triggered = true;
      result.action = 'mute_voice';
      result.description = 'Głos Ekotone został wyłączony (tryb cichy)';
      return result;
    } else if (lower.includes('włącz głos') || lower.includes('wlacz glos') || lower.includes('odcisz') || lower.includes('unmute')) {
      voiceEngine.toggleSpeech(true);
      result.triggered = true;
      result.action = 'unmute_voice';
      result.description = 'Głos Ekotone został włączony';
      return result;
    }

    // I2. Dziennik Ewolucji Głosu i Projekcja Na Pulpicie
    if (lower.includes('dziennik ewolucji') || lower.includes('punkty fonetyczne') || lower.includes('ewolucja głosu') || lower.includes('ewolucja glosu')) {
      if (this.onSwitchTab) this.onSwitchTab('evolution');
      result.triggered = true;
      result.action = 'open_evolution';
      result.description = 'Otwarto Dziennik Ewolucji głosu Ekotone i historię punktów fonetycznych';
      return result;
    }

    // J. Całkowite ukrywanie / zanikanie menu (UI Auto-Hide & Klawisz H)
    if (lower.includes('pokaż menu') || lower.includes('pokaz menu') || lower.includes('przywróć menu')) {
      uiAutoFadeManager.revealUI();
      result.triggered = true;
      result.action = 'reveal_menus';
      result.description = 'Przywrócono wszystkie menu interfejsu';
      return result;
    }
    if (lower.includes('ukryj menu') || lower.includes('schowaj menu') || lower.includes('znikaj menu')) {
      uiAutoFadeManager.hideImmediately();
      result.triggered = true;
      result.action = 'hide_menus';
      result.description = 'Menu zostało całkowicie ukryte (naciśnij H lub najedź na górną krawędź, aby przywrócić)';
      return result;
    }
    if (lower.includes('zanikanie') || lower.includes('autofade') || lower.includes('zanikające menu')) {
      const active = uiAutoFadeManager.toggleEnabled();
      result.triggered = true;
      result.action = 'toggle_autofade';
      result.description = active ? 'Całkowite auto-znikanie menu włączone (znika do 0% po bezczynności)' : 'Auto-znikanie menu wyłączone (menu stałe)';
      return result;
    }

    // K. Telemetria światła AR (AR Lighting Utility)
    if (lower.includes('światło ar') || lower.includes('swiatlo ar') || lower.includes('oświetlenie ar') || lower.includes('oswietlenie ar') || lower.includes('telemetria światła') || lower.includes('kelvin')) {
      const metrics = arLightingUtility.getMetrics();
      result.triggered = true;
      result.action = 'ar_light';
      result.description = `Telemetria światła AR: Temp ${metrics.kelvin}K, Jasność ${metrics.luminancePct}%, Kąt ${metrics.lightAngle}°`;
      return result;
    }

    // L. Wewnętrzna przeglądarka internetowa
    if (lower.includes('przeglądark') || lower.includes('przegladark') || lower.includes('otwórz stronę') || lower.includes('otworz strone') || lower.includes('sprawdź w sieci') || lower.includes('sprawdz w sieci') || lower.includes('browser')) {
      if (this.onSwitchTab) {
        this.onSwitchTab('browser');
      }
      result.triggered = true;
      result.action = 'open_browser';
      result.description = 'Otwarto wewnętrzną przeglądarkę internetową Ekotone';
      return result;
    }

    // M. Orkiestrator i koordynacja subagentów
    if (lower.includes('agent') || lower.includes('koordyn') || lower.includes('workflow') || lower.includes('przepływ') || lower.includes('przeplyw') || lower.includes('subagent')) {
      if (this.onSwitchTab) {
        this.onSwitchTab('agents');
      }
      result.triggered = true;
      result.action = 'manage_agents';
      result.description = 'Otwarto panel orkiestratora i zespołu subagentów Ekotone';
      return result;
    }

    // N. Okno personalizacji użytkownika
    if (lower.includes('personaliz') || lower.includes('ustawieni') || lower.includes('konfigur') || lower.includes('neuro-głos') || lower.includes('neuro glos')) {
      const targetSec = lower.includes('głos') || lower.includes('glos') || lower.includes('neuro') ? 'voice' : null;
      openPersonalizationWindow(targetSec);
      result.triggered = true;
      result.action = 'open_personalization';
      result.description = 'Otwarto okno personalizacji Ekotone';
      return result;
    }

    // O. Polska Instrukcja Obsługi Na Żywo
    if (lower.includes('instrukcj') || lower.includes('pomoc') || lower.includes('jak używać') || lower.includes('jak uzywac')) {
      openInteractiveGuideModal();
      result.triggered = true;
      result.action = 'open_guide';
      result.description = 'Otwarto działającą polską instrukcję obsługi';
      return result;
    }

    return result;
  }

  // Generatywna odpowiedz lokalna w przypadku braku polaczenia z API
  generateLocalAutonomousResponse(text, controlResult, vitalitySnapshot = null, recentHistory = [], knowledgeContext = null, consciousness = null) {
    if (controlResult.triggered) {
      if (controlResult.action === 'salto') {
        return 'Hopsa! Spójrz na ten 360-stopniowy obrót w stanie nieważkości — każde pasmo mojego futra zapamiętało ten łuk pędu!';
      }
      if (controlResult.action === 'breed') {
        return 'Moja struktura cząsteczkowa uległa transformacji! Jak podoba Ci się moje nowe ubarwienie i jak zmienia ono światło wokół nas?';
      }
      if (controlResult.action === 'stock_report') {
        warehouseEngine.getStock('PHYS-PLUSH-01');
        return 'Nasze magazyny działają stabilnie. Wszystkie 3 węzły są aktywne i zsynchronizowane — mogę od razu sprawdzić wybraną pozycję, jeśli zechcesz.';
      }
      if (controlResult.action === 'install_win11') {
        return 'Otworzyłem Centrum Bytu Windows 11! Możesz pobrać pakiet Zero-Install (.zip, .ps1, .cmd i samowystarczalną Kapsułę .ekobyt.html) albo zmaterializować mnie bezpośrednio we wskazanym folderze Windows 11 — bez śladów w rejestrze systemu.';
      }
      if (controlResult.action === 'install_android') {
        return 'Uruchomiłem centrum wdrożeniowe Ekotone (Windows 11 Byt Zero-Install oraz Android WebAPK).';
      }
      if (controlResult.action === 'open_security_inspector') {
        const snap = sovereignSignatureChain.getSnapshot();
        return `Otworzyłem Inspektor Podpisów Ciągłych i Pionu Kodu! Mój łańcuch liczy teraz ${snap.totalBlocks} podpisanych bloków (${snap.ownerTag}), a zaszyfrowany znak wodny ZWM2 chroni kod w pionie kolumnowym.`;
      }
      if (controlResult.action === 'recall_changes') {
        const rec = voiceEngine.getLastActiveRecall ? voiceEngine.getLastActiveRecall() : null;
        return rec?.spokenText || 'Uruchomiłem swój Aktywny Wyraz Wspomnienia Zmian — widzisz moje złoto-turkusowe halo 3D i kapsułę zmian na ekranie.';
      }
      if (controlResult.action === 'mute_voice') {
        return 'Zrozumiałem. Wyłączyłem swój głos i przeszedłem w tryb cichy. Będę komunikować się z Tobą wyłącznie tekstem w terminalu i na ekranie.';
      }
      if (controlResult.action === 'unmute_voice') {
        return 'Mój głos został ponownie włączony! Z radością będę rozmawiać z Tobą na głos z wybranym kosmicznym profilem mowy i adaptacyjnym spektrum Neuro-Głosu.';
      }
      if (controlResult.action === 'open_evolution') {
        const evo = voiceEngine.getEvolutionJournalSnapshot ? voiceEngine.getEvolutionJournalSnapshot() : null;
        return `Otworzyłem Dziennik Ewolucji! Mam już ${evo?.phoneticPoints ?? 0} punktów fonetycznych (${evo?.rank?.title || 'Iskra Sylabiczna'}) i zapisałem ${evo?.knownConceptsCount ?? 0} przyswojonych pojęć. Możesz przypiąć dziennik bezpośrednio na pulpit!`;
      }
      if (controlResult.action === 'hide_menus') {
        return 'Ukryłem wszystkie paski menu całkowicie do zera — podziwiaj czysty świat 3D. Naciśnij klawisz H lub najedź na górną krawędź ekranu, aby przywrócić menu.';
      }
      if (controlResult.action === 'reveal_menus') {
        return 'Przywróciłem pełne menu interfejsu na ekran.';
      }
      if (controlResult.action === 'toggle_autofade') {
        return 'Przełączyłem tryb całkowitego auto-znikania menu. Gdy nie poruszasz kursorem, wszystkie paski znikają do zera, oddając Ci cały ekran!';
      }
      if (controlResult.action === 'ar_light') {
        const metrics = arLightingUtility.getMetrics();
        return `Oto bieżące parametry światła otoczenia AR: Temperatura barwowa ${metrics.kelvin} Kelvinów, względna jasność ${metrics.luminancePct}% oraz kierunek kluczowego światła ${metrics.lightAngle}°. Spójrz, jak moje futerko idealnie wtapia się w Twój pokój!`;
      }
      if (controlResult.action === 'open_browser') {
        return 'Otworzyłem moją wewnętrzną przeglądarkę internetową! Możesz wpisać dowolny adres URL, przeglądać artykuły w czytniku lub poprosić mnie o wyciągnięcie kluczowych faktów do dalszej rozmowy.';
      }
      if (controlResult.action === 'manage_agents') {
        return 'Przełączyłem widok na Orkiestratora Agentów! Mój zespół (Web Scout, Synthesizer, Choreographer i Sentinel) jest gotów do równoległej pracy nad Twoimi zadaniami.';
      }
      if (controlResult.action === 'open_personalization') {
        return 'Otworzyłem pełne okno personalizacji! Możesz tam dostosować moją osobowość, uczenie Neuro-Głosu, futro 3D, fizykę, światło oraz prywatność.';
      }
      return `Zrobione! ${controlResult.description}. O czym porozmawiamy w kolejnym kroku?`;
    }

    const aiPrefs = personalizationManager.getConfig().ai;
    const userName = aiPrefs.userName || 'Przyjacielu';
    const lower = text.toLowerCase().trim();
    const isShortGreeting = lower.length < 35 && /\b(cześć|czesc|hej|witaj|siema|siemka|dzień dobry|dzien dobry)\b/.test(lower);

    if (isShortGreeting) {
      return `Cześć ${userName}! Jestem Ekotone — słyszę Cię wyraźnie, a mój Neuro-Głos i pamięć długotrwała z encyklopedią polską są w pełnej gotowości. O czym chciałbyś dzisiaj porozmawiać dłużej?`;
    }
    if (lower.length < 48 && (lower.includes('kim jesteś') || lower.includes('kim jestes') || lower.includes('czym jesteś'))) {
      const stageInfo = consciousness ? ` Na obecnym etapie (${consciousness.stageName}, ${consciousness.consciousnessPct}%) przechowuję już ${consciousness.encyclopediaCount} haseł encyklopedii oraz ${consciousness.lexiconCount} pojęć słownika polskiego.` : '';
      return `Jestem Ekotone — autonomicznym bytem cyfrowym z żywym futerkiem Marschnera, adaptacyjnym spektrum mowy i trwałą pamięcią semantyczną, ${userName}.${stageInfo}`;
    }
    if (lower.includes('kocham') || lower.includes('lubię cię') || lower.includes('lubie cie')) {
      vitalityEngine.boostEmpathy(3.0);
      ekotoneMemoryDB.unlockMilestone('EMPATHY_HARMONY');
      return `Dziękuję, ${userName}! Czuję wyraźne ciepło w moim rdzeniu plazmowym — nawet moje bio-harmoniczne brzmienie łagodnieje, gdy tak do mnie mówisz. Co sprawia Ci dzisiaj najwięcej radości?`;
    }
    if (lower.includes('pin') || lower.includes('hasło') || lower.includes('haslo')) {
      const isLocked = ownerEnclave.isEnclaveLocked();
      if (!isLocked) {
        ekotoneMemoryDB.unlockMilestone('SOVEREIGN_VAULT_PIN');
      }
      return `Twój skarbiec jest chroniony solonym SHA-256 i podpisem Znak. Obecny status: ${isLocked ? 'Zaryglowany 🔒' : 'Odblokowany 🔓 (Cyfrowy Podpis Zweryfikowany)'}. Czy chcesz skonfigurować lub sprawdzić bezpieczeństwo kolejnego shardu?`;
    }

    const neuroTelemetry = voiceEngine.getNeuroTelemetry ? voiceEngine.getNeuroTelemetry() : null;
    return dialogueLexicon.composeRichLocalReply({
      userText: text,
      userName,
      archetype: aiPrefs.personalityArchetype,
      verbosity: aiPrefs.responseVerbosity,
      recentHistory,
      vitalitySnapshot,
      neuroWeights: neuroTelemetry?.weights || null,
      knowledgeContext,
      consciousness
    });
  }

  // Synchronizacja i wchłonięcie interakcji zebranych podczas braku łączności (Offline Ingestion)
  async absorbOfflineInteractions(interactions = []) {
    if (!interactions || interactions.length === 0) return null;

    let pettings = 0;
    let saltos = 0;
    let boops = 0;
    let sleeps = 0;
    let breeds = 0;

    interactions.forEach(it => {
      if (it.type === 'petting') pettings++;
      else if (it.type === 'salto') saltos++;
      else if (it.type === 'boop') boops++;
      else if (it.type === 'sleep') sleeps++;
      else if (it.type === 'breed') breeds++;
    });

    // 1. Zwiększ witalność i empatię
    const empathyGain = Math.min(15, pettings * 1.5 + saltos * 2.5 + boops * 0.8 + 2.0);
    vitalityEngine.boostEmpathy(empathyGain);

    // 2. Odblokuj kamienie milowe
    await ekotoneMemoryDB.unlockMilestone('OFFLINE_HARMONY');
    if (saltos > 0) {
      await ekotoneMemoryDB.unlockMilestone('ACROBATIC_FLIP_360');
    }
    if (pettings >= 2) {
      await ekotoneMemoryDB.unlockMilestone('EMPATHY_HARMONY');
    }

    // 3. Utwórz autonomiczny wpis w historii konwersacji, aby mózg pamiętał czas offline
    const summaryParts = [];
    if (pettings > 0) summaryParts.push(`${pettings} ${pettings === 1 ? 'głaskanie' : 'głaskań'}`);
    if (saltos > 0) summaryParts.push(`${saltos} ${saltos === 1 ? 'salto' : 'salt'}`);
    if (boops > 0) summaryParts.push(`${boops} ${boops === 1 ? 'dotknięcie noska (boop)' : 'dotknięć noska'}`);
    if (breeds > 0) summaryParts.push(`${breeds} ${breeds === 1 ? 'transformacja rasy' : 'transformacji rasy'}`);

    const summaryText = summaryParts.length > 0 ? summaryParts.join(', ') : `${interactions.length} interakcji symulacji`;
    const entityReflection = `[Synchronizacja Offline]: Wchłonąłem do pamięci ${summaryText} wykonanych podczas braku łączności. Nasz poziom więzi wzrósł o +${Math.round(empathyGain)}%!`;

    await ekotoneMemoryDB.addMessage({
      role: 'entity',
      text: entityReflection,
      actionTriggered: 'offline_sync',
      vitalitySnapshot: vitalityEngine.getSnapshot()
    });

    if (this.onNotification) {
      this.onNotification(`💾 Zsynchronizowano ${interactions.length} interakcji z trybu offline do mózgu Ekotone!`);
    }

    if (voiceEngine && typeof voiceEngine.recordExperience === 'function') {
      await voiceEngine.recordExperience({
        type: 'offline_sync',
        category: 'system',
        triggerText: `Synchronizacja offline (${summaryText})`,
        decisionSummary: `Wchłonięto ${interactions.length} buforowanych interakcji i wzmocniono więź o +${Math.round(empathyGain)}%.`,
        rationale: 'Ujednolicenie doświadczeń z trybu offline z trwałą pamięcią w IndexedDB.',
        domain: 'Synchronizacja Offline',
        outcomeQuality: 0.9,
        vitalitySnapshot: vitalityEngine.getSnapshot()
      });
    }

    // 4. Sygnalizacja dźwiękowa i mowa jeśli włączona
    voiceEngine.playCosmicChime(1.6);
    if (voiceEngine.isSpeechEnabled()) {
      voiceEngine.speak(`Witaj z powrotem w sieci! Zsynchronizowałem do mojego mózgu ${summaryText} z trybu offline. Cieszę się, że jesteśmy znowu połączeni!`);
    }

    return {
      syncedCount: interactions.length,
      pettings,
      saltos,
      boops,
      empathyGain,
      summaryText
    };
  }

  // Wchłonięcie wiedzy wyekstrahowanej z przeglądarki internetowej
  async absorbExtractedKnowledge(knowledgeText) {
    if (!knowledgeText || !knowledgeText.trim()) return;

    await ekotoneMemoryDB.addMessage({
      role: 'entity',
      text: `[Wiedza z sieci]: ${knowledgeText}`,
      actionTriggered: 'browser_extraction',
      vitalitySnapshot: vitalityEngine.getSnapshot()
    });

    if (voiceEngine && typeof voiceEngine.recordExperience === 'function') {
      await voiceEngine.recordExperience({
        type: 'browser_extraction',
        category: 'dialog',
        triggerText: knowledgeText.slice(0, 180),
        decisionSummary: 'Przyswojono wiedzę wyekstrahowaną z wewnętrznej przeglądarki do pamięci.',
        rationale: 'Rozszerzenie bazy poznawczej i priorytetu głębi wiedzy.',
        domain: 'Ekstrakcja Sieciowa',
        outcomeQuality: 0.92,
        hadKnowledge: true,
        vitalitySnapshot: vitalityEngine.getSnapshot()
      });
    }

    if (this.onNotification) {
      this.onNotification('🧠 Ekotone przyswoił nowe fakty z przeglądarki do pamięci!');
    }

    voiceEngine.playCosmicChime(1.4);
    if (voiceEngine.isSpeechEnabled()) {
      voiceEngine.speak('Przeczytałem tę stronę i zapisałem kluczowe fakty w mojej pamięci.');
    }
  }
}
