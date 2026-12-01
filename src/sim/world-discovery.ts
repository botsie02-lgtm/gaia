/** World-only adapter. No authoritative terrain, source registry or other agents. */
import type { Agent, Position } from './model.js';
import type { Decision } from './agents/index.js';
import type { Goal, GoalEvaluation, MotivationInput } from './agents/motivations/index.js';
import type { Observation } from './perception/index.js';
import { createDiscoveryState, observeDiscovery, planDiscovery, restoreDiscoveryState } from './agents/navigation/discovery.js';
import type { DiscoveryGeometry } from './agents/navigation/discovery.js';

export interface SurveySelection {
  readonly tick: number;
  readonly goal: 'obtain-water' | 'obtain-food';
  readonly to: Readonly<Position>;
  readonly estimatedNewEdges: number;
}

export function initializeDiscovery(agent: Agent, geometry: DiscoveryGeometry): void {
  agent.discoveryState=restoreDiscoveryState(createDiscoveryState(agent.id,geometry));
}

export function observeWorldDiscovery(agent: Agent, observation: Observation): void {
  if(!agent.discoveryState) throw new Error('Missing individual discovery state');
  agent.discoveryState=observeDiscovery(agent.discoveryState,observation);
  delete agent.surveySelection;
}

/** Post-arbitration substitution. Both requests have the same cost, action
 * kind and null target identity. No blocked goal is reopened. A speculative
 * plan is never retained unless its actual move is selected. */
export function selectSurvey(agent: Agent,input: MotivationInput,goal: Goal|null,
  evaluations: readonly GoalEvaluation[],decision: Decision): Decision|null {
  if(goal!=='obtain-water'&&goal!=='obtain-food') return null;
  const e=evaluations.find(v=>v.goal===goal);
  if(!e||e.feasibility!=='search-only'||e.opportunity!=='unknown'||e.targetId!==null||
    e.decision?.action.kind!=='move'||decision.action.kind!=='move'||
    input.own.resting||input.own.energy<=12||input.observation.range===0) return null;
  if(goal==='obtain-water'&&input.drinking&&input.drinking.freeCapacityKg<input.drinking.doseKg) return null;
  if(goal==='obtain-food'&&input.feeding&&input.feeding.freeCapacityKg<input.feeding.doseKg)return null;
  if(!agent.discoveryState) throw new Error('Missing individual discovery state');
  const plan=planDiscovery(input.observation,input.memory,agent.discoveryState);
  if(plan.decision?.action.kind!=='move') return null;
  agent.discoveryState=restoreDiscoveryState(plan.nextState);
  agent.surveySelection=Object.freeze({tick:input.observation.tick,goal,
    to:plan.decision.action.to,estimatedNewEdges:plan.estimatedNewEdges});
  return plan.decision;
}
