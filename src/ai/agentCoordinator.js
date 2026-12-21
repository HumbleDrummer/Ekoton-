// @ts-nocheck -- TODO: migrate to strict checkJs
// Orkiestrator i koordynator subagentów AI dla Ekotone (Ekotone Multi-Agent Coordinator)
// Zarządza subagentami: Web Scout, Synthesizer, Choreographer (3D), Sentinel (Enklawa)
// Obsługuje graf zależności zadań (Workflow DAG) i raportowanie postępów na żywo

import { voiceEngine } from './voiceEngine.js';
import { superConsciousnessKernel } from './superConsciousnessKernel.js';

export class AgentCoordinator {
  constructor({ blobCreature, furSystem, envManager, onNotification }) {
    this.creature = blobCreature;
    this.furSystem = furSystem;
    this.envManager = envManager;
    this.onNotification = onNotification;

    this.activeTasks = [];
    this.completedTasks = [];
    this.listeners = new Set();

    this.agents = [
      {
        id: 'scout',
        name: 'Web Scout',
        icon: '🔭',
        role: 'web_scout',
        status: 'ready', // 'ready' | 'working' | 'done' | 'error'
        currentTask: 'Oczekiwanie na dyspozycję'
      },
      {
        id: 'synthesizer',
        name: 'Synthesizer',
        icon: '🧠',
        role: 'synthesizer',
        status: 'ready',
        currentTask: 'Oczekiwanie na dyspozycję'
      },
      {
        id: 'choreographer',
        name: 'Choreographer 3D',
        icon: '🎭',
        role: 'choreographer',
        status: 'ready',
        currentTask: 'Oczekiwanie na dyspozycję'
      },
      {
        id: 'sentinel',
        name: 'Sentinel Enklawy',
        icon: '🛡️',
        role: 'sentinel',
        status: 'ready',
        currentTask: 'Monitorowanie bezpieczeństwa'
      }
    ];
  }

  // Uruchomienie skoordynowanego przepływu pracy (Workflow)
  async dispatchWorkflow(userGoal, urlContext = null) {
    if (!userGoal || !userGoal.trim()) return null;

    const gate = superConsciousnessKernel.evaluatePolicyGate({ userText: userGoal, action: 'workflow_dispatch' });
    if (!gate.allowed) {
      if (gate.requiresHumanApproval) {
        superConsciousnessKernel.queueHumanApproval(userGoal, 'workflow_dispatch');
      }
      if (this.onNotification) {
        this.onNotification(gate.reason);
      }
      return { success: false, blocked: true, error: gate.reason };
    }

    const useExternalModel = !superConsciousnessKernel.standaloneLocalOnly;
    const workflowId = 'wf_' + Date.now();
    const workflow = {
      id: workflowId,
      goal: userGoal,
      startedAt: Date.now(),
      status: 'in_progress',
      stages: [
        { id: 'scout_stage', agent: 'scout', name: 'Zwiad i ekstrakcja danych sieciowych', status: 'pending', output: null },
        { id: 'synth_stage', agent: 'synthesizer', name: 'Synteza wiedzy i wnioskowanie', status: 'pending', output: null },
        { id: 'choreo_stage', agent: 'choreographer', name: 'Dostosowanie symulacji 3D i ekspresji', status: 'pending', output: null },
        { id: 'sentinel_stage', agent: 'sentinel', name: 'Weryfikacja integralności i podpisu', status: 'pending', output: null }
      ]
    };

    this.activeTasks.unshift(workflow);
    this.notify();

    if (this.onNotification) {
      this.onNotification(`Orkiestrator Ekotone: Rozpoczęto koordynację 4 subagentów (${useExternalModel ? 'Hybryda' : 'Rdzeń Lokalny'}) dla: „${userGoal.slice(0, 40)}…”`);
    }

    try {
      // ETAP 1: Web Scout
      this.updateAgentStatus('scout', 'working', `Analiza zapytań dla: ${userGoal}`);
      workflow.stages[0].status = 'working';
      this.notify();

      let scoutData = null;
      let scoutStatus = 'done';
      let scoutEpistemic = 'CLAIMED';
      if (useExternalModel) {
        try {
          const res = await fetch('/api/gemini/agent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              agentRole: 'web_scout',
              taskPrompt: `Zbierz kluczowe informacje, dane i fakty na temat: ${userGoal}. Jeśli podano URL: ${urlContext || 'brak'}`,
              contextData: { userGoal, urlContext }
            })
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = await res.json();
          if (!data || typeof data.output !== 'string' || !data.output.trim()) {
            scoutStatus = 'unverified';
            scoutEpistemic = 'UNKNOWN';
            scoutData = 'Brak potwierdzonej odpowiedzi od subagenta Web Scout (output pusty).';
          } else {
            scoutData = data.output;
          }
        } catch (err) {
          scoutStatus = 'error';
          scoutEpistemic = 'UNKNOWN';
          scoutData = `Błąd subagenta Web Scout (${err?.message || 'brak połączenia'}): brak zebranych danych.`;
        }
      } else {
        scoutStatus = 'unverified';
        scoutEpistemic = 'UNKNOWN';
        scoutData = `[Rdzeń Lokalny] Brak zapytań sieciowych; nie pobrano zewnętrznych danych dla: ${userGoal}.`;
      }
      workflow.stages[0].status = scoutStatus;
      workflow.stages[0].epistemicStatus = scoutEpistemic;
      workflow.stages[0].output = scoutData;
      this.updateAgentStatus('scout', scoutStatus, scoutStatus === 'error' ? 'Błąd pobierania danych' : (scoutStatus === 'unverified' ? 'Brak zewnętrznego źródła' : 'Odpowiedź odebrana (niezweryfikowana)'));
      this.notify();

      // ETAP 2: Synthesizer
      this.updateAgentStatus('synthesizer', 'working', 'Synteza wniosków z zebranych danych');
      workflow.stages[1].status = 'working';
      this.notify();

      let synthData = null;
      let synthStatus = 'done';
      let synthEpistemic = 'CLAIMED';
      if (useExternalModel) {
        try {
          const res = await fetch('/api/gemini/agent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              agentRole: 'synthesizer',
              taskPrompt: `Przygotuj zwięzłe podsumowanie (2-3 zdania) i wnioski z zebranych faktów:`,
              contextData: scoutData
            })
          });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = await res.json();
          if (!data || typeof data.output !== 'string' || !data.output.trim()) {
            synthStatus = 'unverified';
            synthEpistemic = 'UNKNOWN';
            synthData = 'Brak potwierdzonej syntezy od modelu (output pusty).';
          } else {
            synthData = data.output;
          }
        } catch (err) {
          synthStatus = 'error';
          synthEpistemic = 'UNKNOWN';
          synthData = `Błąd syntezy (${err?.message || 'brak połączenia'}): nie zweryfikowano spójności wiedzy.`;
        }
      } else {
        synthStatus = 'unverified';
        synthEpistemic = 'UNKNOWN';
        synthData = `[Rdzeń Lokalny] Nie uruchomiono modelu zewnętrznego; brak nowej syntezy dla „${userGoal.slice(0, 60)}”.`;
      }
      workflow.stages[1].status = synthStatus;
      workflow.stages[1].epistemicStatus = synthEpistemic;
      workflow.stages[1].output = synthData;
      this.updateAgentStatus('synthesizer', synthStatus, synthStatus === 'error' ? 'Błąd syntezy' : (synthStatus === 'unverified' ? 'Brak weryfikacji modelu' : 'Synteza odebrana (niezweryfikowana)'));
      this.notify();

      // ETAP 3: Choreographer 3D
      this.updateAgentStatus('choreographer', 'working', 'Aktywacja animacji i parametrów sceny');
      workflow.stages[2].status = 'working';
      this.notify();

      let choreoExecuted = false;
      if (this.creature && this.creature.triggerSalto) {
        this.creature.triggerSalto('corkscrew', null, null);
        choreoExecuted = true;
      }
      if (this.creature && this.creature.setSmileJoy) {
        this.creature.setSmileJoy(0.95);
        choreoExecuted = true;
      }
      workflow.stages[2].status = choreoExecuted ? 'done' : 'unverified';
      workflow.stages[2].epistemicStatus = choreoExecuted ? 'EXECUTED_RESULT' : 'UNKNOWN';
      workflow.stages[2].output = choreoExecuted
        ? 'Wywołano animację 3D i ustawiono docelowy poziom radości.'
        : 'Brak podłączonej instancji sceny 3D; nie wykonano animacji.';
      this.updateAgentStatus('choreographer', workflow.stages[2].status, choreoExecuted ? 'Animacja 3D wywołana' : 'Brak sceny 3D');
      this.notify();

      // ETAP 4: Sentinel (brak kryptograficznej weryfikacji podpisu w tym przepływie)
      this.updateAgentStatus('sentinel', 'working', 'Sprawdzanie dostępności weryfikacji');
      workflow.stages[3].status = 'working';
      this.notify();

      workflow.stages[3].status = 'unverified';
      workflow.stages[3].epistemicStatus = 'UNKNOWN';
      workflow.stages[3].output = 'Niezweryfikowano: ten przepływ nie wykonuje kryptograficznej weryfikacji podpisu cyfrowego ani audytu integralności pamięci.';
      this.updateAgentStatus('sentinel', 'unverified', 'Brak kryptograficznej weryfikacji w tym workflow');

      const hasError = workflow.stages.some((s) => s.status === 'error');
      const hasUnverified = workflow.stages.some((s) => s.status === 'unverified');
      workflow.status = hasError ? 'completed_with_errors' : (hasUnverified ? 'completed_unverified' : 'completed');
      workflow.finalOutput = synthData;
      this.notify();

      if (voiceEngine && typeof voiceEngine.recordExperience === 'function') {
        voiceEngine.recordExperience({
          type: 'workflow',
          category: 'system',
          triggerText: userGoal,
          decisionSummary: `Workflow (${workflow.status}): „${String(synthData || '').slice(0, 120)}”`,
          rationale: 'Orkiestracja Web Scout -> Synthesizer -> Choreographer -> Sentinel (status Sentinel: unverified).',
          domain: 'Orkiestracja Agentów',
          outcomeQuality: hasError ? 0.2 : (hasUnverified ? 0.5 : 0.8),
          hadKnowledge: synthStatus === 'done'
        });
      }

      return {
        success: !hasError,
        verified: false,
        status: workflow.status,
        workflowId,
        scoutData,
        synthData,
        message: synthData
      };
    } catch (err) {
      workflow.status = 'error';
      workflow.error = err.message;
      this.notify();
      return { success: false, error: err.message };
    }
  }

  updateAgentStatus(agentId, status, task) {
    const ag = this.agents.find(a => a.id === agentId);
    if (ag) {
      ag.status = status;
      ag.currentTask = task;
    }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify() {
    this.listeners.forEach(fn => {
      try { fn(this.getState()); } catch {}
    });
  }

  getState() {
    return {
      agents: this.agents,
      activeTasks: this.activeTasks,
      completedTasks: this.completedTasks
    };
  }
}
