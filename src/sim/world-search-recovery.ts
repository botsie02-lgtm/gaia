/** Controller adapter; the merged recovery policy owns arbitration and feedback. */
import type { Agent, World } from './model.js';
import type { MotivationInput } from './agents/motivations/index.js';
import { createSearchRecoveryState, decideSearchRecovery, resolveSearchRecoveryFeedback, restoreSearchRecoveryState, DEFAULT_SEARCH_RECOVERY } from './agents/motivations/search-recovery.js';
import type { SearchRecoveryDecision, SearchRecoveryFeedback } from './agents/motivations/search-recovery.js';
import type { ResolvedAction } from './world-biology.js';
import { restoreDiscoveryState } from './agents/navigation/discovery.js';
import { actualAdaptiveFeedback } from './world-survival.js';

export type RecoveryArbitration = Omit<SearchRecoveryDecision,'nextState'|'discoveryState'|'base'> & {
  readonly base: Omit<SearchRecoveryDecision['base'],'nextState'>;
  readonly surveyPlanned: boolean;
};
export function initializeRecovery(agent:Agent):void {
  agent.recoveryState=createSearchRecoveryState(agent.id);
  Object.defineProperty(agent,'adaptiveState',{get:()=>agent.recoveryState!.adaptive,enumerable:true,configurable:false});
  Object.defineProperty(agent,'goalState',{get:()=>agent.recoveryState!.adaptive.commitment,enumerable:true,configurable:false});
}
export function planRecovery(world:World,agent:Agent,input:MotivationInput):void {
  if(!agent.recoveryState||!agent.discoveryState||!world.motivationConfig||!world.searchRecovery)
    throw new Error('Missing initialized search recovery state');
  const observed=agent.discoveryState;
  const result=decideSearchRecovery(input,agent.recoveryState,observed,world.motivationConfig,DEFAULT_SEARCH_RECOVERY);
  // The policy already planned discovery if selected. Never run selectSurvey or planAdaptive here.
  const surveyPlanned=result.discoveryState!==observed;
  agent.discoveryState=surveyPlanned?restoreDiscoveryState(result.discoveryState):observed;
  agent.recoveryState=result.nextState;
  agent.decision=result.decision;
  const {nextState:_state,discoveryState:_discovery,base,...actual}=result;
  const {nextState:_baseState,...baseEvidence}=base;
  agent.recoveryArbitration=Object.freeze({...actual,base:Object.freeze(baseEvidence),surveyPlanned});
}
export function finishRecovery(agent:Agent,outcome:ResolvedAction):void {
  if(!agent.recoveryState)throw new Error('Missing recovery request');
  const actual=actualAdaptiveFeedback(agent,outcome);
  const feedback:SearchRecoveryFeedback=Object.freeze({...actual,
    ...(outcome.kind==='move'?{movedTo:Object.freeze({x:agent.x,y:agent.y})}:{})});
  agent.recoveryState=restoreSearchRecoveryState(resolveSearchRecoveryFeedback(agent.recoveryState,feedback));
  agent.adaptiveFeedback=feedback;
}
