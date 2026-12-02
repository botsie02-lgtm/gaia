/** Independent reliability experiment. No World activation or authority changes. */
import {decideMixedRecovery,createMixedRecoveryState,restoreMixedRecoveryState,resolveMixedRecoveryFeedback} from './mixed-needs-recovery.js';
import type {MixedRecoveryState,MixedRecoveryDecision,MixedEvaluation} from './mixed-needs-recovery.js';
import {restoreSearchRecoveryState} from './search-recovery.js';
import type {SearchRecoveryFeedback,RecoveryTuning} from './search-recovery.js';
import {restoreAdaptiveState} from './adaptive.js';
import {createMotivationConfig} from './index.js';
import type {Goal,GoalEvaluation,MotivationConfig,MotivationInput} from './index.js';
import {decideAgent} from '../index.js';
import type {Decision} from '../index.js';
import {planDiscovery} from '../navigation/discovery.js';
import type {DiscoveryState} from '../navigation/discovery.js';

type Need='obtain-food'|'obtain-water';
type Approach=Readonly<{goal:Need;targetId:number;x:number;y:number;tick:number}>;
const URGENT=.55;
const isNeed=(e:GoalEvaluation)=>e.goal==='obtain-food'||e.goal==='obtain-water';
const known=(e:GoalEvaluation)=>isNeed(e)&&e.feasibility==='requestable'&&e.targetId!==null;
const unknown=(e:GoalEvaluation)=>isNeed(e)&&e.feasibility==='search-only';
const integer=(v:unknown,min=0):number=>{
 if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min)throw new RangeError('Invalid reliability integer');
 return v;
};
const record=(v:unknown):void=>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw new TypeError('Invalid reliability record');
};
export interface ReliabilityTuning {
 readonly work:'delivery-only'|'none'|'merged';
 readonly contextBonus:number;
 readonly neglectBonus:number;
}
export const DEFAULT_RELIABILITY:ReliabilityTuning=Object.freeze({work:'delivery-only',contextBonus:.08,neglectBonus:.16});
export function createReliabilityTuning(options:Partial<ReliabilityTuning>={}):ReliabilityTuning{
 record(options);const {work,contextBonus,neglectBonus}={...DEFAULT_RELIABILITY,...options};
 if(!['delivery-only','none','merged'].includes(work)||!Number.isFinite(contextBonus)||contextBonus<0||contextBonus>.16||
    !Number.isFinite(neglectBonus)||neglectBonus<0||neglectBonus>.5)throw new RangeError('Invalid reliability tuning');
 return Object.freeze({work,contextBonus,neglectBonus});
}
export interface ReliabilityState {
 readonly version:1;
 /** Sole nested pending request and adaptive commitment. */
 readonly mixed:MixedRecoveryState;
 /** Only immediately preceding actual known-resource approach. */
 readonly approach:Approach|null;
}
export interface ReliabilityEvaluation extends MixedEvaluation {
 readonly contextBonus:number;
 readonly safeDelivery:boolean;
}
export interface ReliabilityDecision extends Omit<MixedRecoveryDecision,'evaluations'|'nextState'>{
 readonly evaluations:readonly ReliabilityEvaluation[];
 readonly nextState:ReliabilityState;
 /** Alternative derived from genuine current hub/terrain evidence. */
 readonly delivery:Decision|null;
}
export function restoreReliabilityState(value:unknown):ReliabilityState{
 record(value);const s=value as ReliabilityState;
 if(s.version!==1)throw new RangeError('Invalid reliability version');
 const mixed=restoreMixedRecoveryState(s.mixed);
 let approach:Approach|null=null;
 if(s.approach!==null){
  record(s.approach);const a=s.approach;
  if(a.goal!=='obtain-food'&&a.goal!=='obtain-water')throw new RangeError('Invalid approach goal');
  const tick=integer(a.tick);
  if(tick!==mixed.recovery.adaptive.lastTick-Number(mixed.pending!==null))
   throw new RangeError('Invalid approach chronology');
  approach=Object.freeze({goal:a.goal,targetId:integer(a.targetId,1),x:integer(a.x),y:integer(a.y),tick});
 }
 return Object.freeze({version:1,mixed,approach});
}
export function createReliabilityState(id:number,tick=0):ReliabilityState{
 return restoreReliabilityState({version:1,mixed:createMixedRecoveryState(id,tick),approach:null});
}
/** Restrict a new unloading alternative to a currently visible hub, zero
 * or one real move away, with enough remaining pause and energy to finish.
 * The ordinary navigator validates passable route and derives the request.
 * No new collection during an urgent unknown-resource pause. */
function deliveryAlternative(input:MotivationInput,p:MixedRecoveryDecision):{decision:Decision;targetId:number}|null{
 const {observation:o,own}=input,r=p.nextState.recovery;
 if(!o.hub||own.cargo.wood+own.cargo.stone===0||p.reason==='mandatory-rest'||
    r.returnRetryAt>o.tick||r.retryAt<=o.tick||
    p.base.evaluations.some(known)||
    !p.base.evaluations.some(e=>unknown(e)&&e.urgency>=URGENT))return null;
 const distance=Math.abs(o.hub.x-o.observer.x)+Math.abs(o.hub.y-o.observer.y);
 if(distance>1||r.retryAt-o.tick<distance+1||own.energy<=13+distance)return null;
 // Respect the existing ordinary-goal cooldown, even if its original
 // collection/return candidate would have been absent or deferred.
 const gather=p.evaluations.find(e=>e.goal==='gather')!;
 const evidence=r.adaptive.evidence.find(e=>e.goal==='gather')!;
 if(gather.blockedUntil!==null||evidence.retryAt>o.tick)return null;
 const d=decideAgent({...o,deposits:[]},{...input.memory,
  entries:input.memory.entries.filter(e=>e.value.kind!=='deposit')},own,input.policy);
 if(d.action.kind==='deliver'&&distance===0&&d.action.targetId===o.hub.id||
    d.action.kind==='move'&&distance===1&&d.action.to.x===o.hub.x&&d.action.to.y===o.hub.y)
  return {decision:d,targetId:o.hub.id};
 return null;
}
/** Local contextual utility, never a new resource fact. Direct consumption
 * can close a real opportunity immediately; an actual adjacent previous
 * approach can justify a small continuity preference for the same source.
 * Neither applies to unknown survey or a blocked/cooling resource. */
export function decideReliability(input:MotivationInput,previous:ReliabilityState,discovery:DiscoveryState,
 overrides:Partial<MotivationConfig>={},recoveryOptions:Partial<RecoveryTuning>={},
 options:Partial<ReliabilityTuning>={}):ReliabilityDecision{
 const s=restoreReliabilityState(previous),t=createReliabilityTuning(options),c=createMotivationConfig(overrides);
 const mixed=input.feeding!==undefined&&input.drinking!==undefined;
 const old=decideMixedRecovery(input,s.mixed,discovery,c,recoveryOptions,
  mixed?{pauseWork:t.work==='merged',neglectBonus:t.neglectBonus}:{});
 const bases=old.base.evaluations,o=input.observation;
 const alternative=mixed&&t.work==='delivery-only'?deliveryAlternative(input,old):null;
 const evaluations:readonly ReliabilityEvaluation[]=Object.freeze(old.evaluations.map(e=>{
  const b=bases.find(v=>v.goal===e.goal)!;
  const action=b.decision?.action;
  const otherUnknown=bases.some(v=>v.goal!==b.goal&&unknown(v)&&v.urgency>=URGENT);
  const direct=action?.kind==='feed'||action?.kind==='drink';
  const continuity=action?.kind==='move'&&s.approach?.goal===e.goal&&s.approach.targetId===b.targetId&&
   s.approach.x===o.observer.x&&s.approach.y===o.observer.y;
  const contextBonus=mixed&&known(b)&&b.urgency>=URGENT&&e.score!==null&&otherUnknown&&
    (direct||continuity)?t.contextBonus:0;
  const safeDelivery=e.goal==='gather'&&alternative!==null;
  // No return priority over critical known needs or mandatory rest. This
  // is a bounded use of a pause already imposed by the inherited policy.
  // Preserve a real voluntary-rest choice if its utility is greater.
  const returnScore=safeDelivery?Math.max(0,.72-Math.min(.24,.03*old.nextState.recovery.adaptive.evidence.find(v=>v.goal==='gather')!.streak)):null;
  return Object.freeze({...e,score:safeDelivery?Math.max(e.score??0,returnScore!):e.score===null?null:e.score+contextBonus,
   contextBonus,safeDelivery});
 }));
 let selected=old.selectedGoal,reason=old.reason;
 if(mixed&&old.reason!=='mandatory-rest'){
  const eligible=evaluations.filter(e=>e.score!==null&&e.score>0).sort((a,b)=>b.score!-a.score!);
  selected=eligible[0]?.goal??null;reason=selected?'recovery-best':'idle';
  const prior=s.mixed.recovery.adaptive.commitment,committed=eligible.find(e=>e.goal===prior.goal);
  if(selected&&committed&&selected!==committed.goal&&o.tick-prior.sinceTick<c.maxCommitmentTicks&&
   eligible[0]!.score!-committed.score!<=c.switchMargin){selected=committed.goal;reason='persist';}
 }
 const useDelivery=selected==='gather'&&alternative!==null;
 let result=old;
 if(selected!==old.selectedGoal||useDelivery){
  const chosen=bases.find(e=>e.goal===selected);
  const surveying=!useDelivery&&chosen!==undefined&&unknown(chosen)&&chosen.decision?.action.kind==='move';
  let decision=useDelivery?alternative!.decision:chosen?.decision??
   Object.freeze({intention:'No positive reliability goal',action:Object.freeze({kind:'idle' as const})});
  let discoveryState=discovery;
  if(surveying){
   if(old.nextState.recovery.adaptive.pending?.search){decision=old.decision;discoveryState=old.discoveryState;}
   else {const proposal=planDiscovery(o,input.memory,discovery);
    if(proposal.decision){decision=proposal.decision;discoveryState=proposal.nextState;}}
  }
  const next=old.nextState,rec=next.recovery,prior=s.mixed.recovery.adaptive.commitment;
  const commitment={version:1 as const,observerId:prior.observerId,lastTick:o.tick,goal:selected,
   sinceTick:selected!==null&&selected===prior.goal&&o.tick-prior.sinceTick<c.maxCommitmentTicks?prior.sinceTick:o.tick};
  const id=useDelivery?alternative!.targetId:chosen?.targetId??null;
  let sources=[...rec.adaptive.sources],nutrition=rec.nutrition;
  if(selected==='obtain-water'&&id!==null&&!sources.some(v=>v.id===id)){
   const v=o.waterSources?.find(v=>v.id===id)??input.memory.entries.find(e=>e.status!=='absent'&&e.value.kind==='water-source'&&e.value.id===id)?.value;
   if(v?.kind==='water-source')sources=[{id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:0},...sources].slice(0,8);
  }
  if(selected==='obtain-food'&&id!==null&&nutrition&&!nutrition.sources.some(v=>v.id===id)){
   const v=o.foodSources?.find(v=>v.id===id)??input.memory.entries.find(e=>e.status!=='absent'&&e.value.kind==='food-source'&&e.value.id===id)?.value;
   if(v?.kind==='food-source')nutrition={...nutrition,sources:[{id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:0},...nutrition.sources].slice(0,8)};
  }
  const action=decision.action;
  const adaptive=restoreAdaptiveState({...rec.adaptive,commitment,sources,pending:{goal:selected,kind:action.kind,targetId:id,
   sequence:action.kind==='feed'||action.kind==='drink'?action.sequence:null,search:surveying}});
  const recovery=restoreSearchRecoveryState({...rec,adaptive,...(nutrition?{nutrition}:{}),pending:{
   to:action.kind==='move'?action.to:null,survey:surveying?{coverage:discoveryState.coverage.reduce((n,v)=>n+v,0),
    target:discoveryState.target,distance:discoveryState.bestDistance}:null,
   returning:useDelivery||selected==='gather'&&evaluations.find(e=>e.goal===selected)?.adjustment==='cargo-return'}});
  const other=action.kind==='feed'?'obtain-water':action.kind==='drink'?'obtain-food':null;
  const nextState=restoreMixedRecoveryState({...next,recovery,pending:{
   preserveSurvey:other!==null&&bases.some(e=>e.goal===other&&unknown(e)&&e.urgency>=URGENT),
   knownApproach:!useDelivery&&chosen!==undefined&&known(chosen)&&action.kind==='move'}});
  result={...old,selectedGoal:selected,reason,decision,discoveryState,nextState};
 }
 return Object.freeze({...result,reason,evaluations,delivery:alternative?.decision??null,
  nextState:restoreReliabilityState({version:1,mixed:result.nextState,approach:s.approach})});
}
export function resolveReliabilityFeedback(state:ReliabilityState,feedback:SearchRecoveryFeedback):ReliabilityState{
 const s=restoreReliabilityState(state),p=s.mixed.recovery.adaptive.pending;
 const mixed=resolveMixedRecoveryFeedback(s.mixed,feedback);
 let approach:Approach|null=null;
 if(s.mixed.pending?.knownApproach&&feedback.actual==='move'&&p&&p.targetId!==null&&
    (p.goal==='obtain-food'||p.goal==='obtain-water')){
  approach={goal:p.goal,targetId:p.targetId,x:feedback.movedTo!.x,y:feedback.movedTo!.y,tick:feedback.tick};
 }
 return restoreReliabilityState({version:1,mixed,approach});
}
