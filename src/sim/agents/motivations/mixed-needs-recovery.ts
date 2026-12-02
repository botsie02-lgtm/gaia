/** Independent opt-in mixed-needs recovery; all physical authorities unchanged. */
import { createSearchRecoveryState, restoreSearchRecoveryState, decideSearchRecovery,
  resolveSearchRecoveryFeedback } from './search-recovery.js';
import type { SearchRecoveryState, SearchRecoveryFeedback, SearchRecoveryDecision,
  RecoveryTuning, RecoveryEvaluation } from './search-recovery.js';
import { restoreAdaptiveState } from './adaptive.js';
import { createMotivationConfig } from './index.js';
import type { Goal, GoalEvaluation, MotivationConfig, MotivationInput } from './index.js';
import { planDiscovery } from '../navigation/discovery.js';
import type { DiscoveryState } from '../navigation/discovery.js';

type Need='obtain-food'|'obtain-water';
const NEEDS=['obtain-water','obtain-food'] as const;
const MAX_COUNT=65535,MAX_NEGLECT=32,MAX_STAMPS=8,URGENT=.55;
const inc=(n:number)=>Math.min(MAX_COUNT,n+1);
function integer(v:unknown,max:number):number{
  if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>max)throw new RangeError('Invalid mixed evidence');
  return v;
}
function record(v:unknown):void{
  if(!v||typeof v!=='object'||Array.isArray(v))throw new TypeError('Invalid mixed record');
}
export interface MixedTuning {
  readonly knownBonus:number;
  readonly neglectBonus:number;
  readonly pauseWork:boolean;
  readonly preserveOtherSurvey:boolean;
}
export const DEFAULT_MIXED_RECOVERY:MixedTuning=Object.freeze({
  knownBonus:.30,neglectBonus:.16,pauseWork:true,preserveOtherSurvey:true
});
export function createMixedTuning(options:Partial<MixedTuning>={}):MixedTuning{
  record(options);
  const {knownBonus,neglectBonus,pauseWork,preserveOtherSurvey}={...DEFAULT_MIXED_RECOVERY,...options};
  for(const n of [knownBonus,neglectBonus])if(!Number.isFinite(n)||n<0||n>.5)throw new RangeError('Invalid mixed bonus');
  if(typeof pauseWork!=='boolean'||typeof preserveOtherSurvey!=='boolean')throw new TypeError('Invalid mixed flags');
  return Object.freeze({knownBonus,neglectBonus,pauseWork,preserveOtherSurvey});
}
export interface NeedRecovery {
  readonly goal:Need;
  /** Eligible urgent intervals without confirmed relief, capped, not urgency. */
  readonly neglected:number;
  readonly surveyAttempts:number;
  readonly approachMoves:number;
  readonly positiveCommits:number;
  readonly zeroCommits:number;
  readonly rejected:number;
}
export interface MixedRecoveryState {
  readonly version:1;
  /** Sole commitment, source stamps, survey episode and pending action authority. */
  readonly recovery:SearchRecoveryState;
  readonly needs:readonly NeedRecovery[];
  readonly pending:Readonly<{preserveSurvey:boolean;knownApproach:boolean}>|null;
}
export interface MixedEvaluation extends RecoveryEvaluation {
  readonly opportunityBonus:number;
  readonly neglectBonus:number;
  readonly pauseWorkReleased:boolean;
}
export interface MixedRecoveryDecision extends Omit<SearchRecoveryDecision,'nextState'|'evaluations'>{
  readonly evaluations:readonly MixedEvaluation[];
  readonly nextState:MixedRecoveryState;
}
export function restoreMixedRecoveryState(value:unknown):MixedRecoveryState{
  record(value);const s=value as MixedRecoveryState;
  if(s.version!==1)throw new RangeError('Invalid mixed version');
  const recovery=restoreSearchRecoveryState(s.recovery);
  if(!Array.isArray(s.needs)||s.needs.length!==2)throw new RangeError('Invalid need evidence count');
  const needs=s.needs.map((e,i)=>{
    record(e);if(e.goal!==NEEDS[i])throw new RangeError('Invalid need evidence order');
    return Object.freeze({goal:e.goal,neglected:integer(e.neglected,MAX_NEGLECT),
      surveyAttempts:integer(e.surveyAttempts,MAX_COUNT),approachMoves:integer(e.approachMoves,MAX_COUNT),
      positiveCommits:integer(e.positiveCommits,MAX_COUNT),zeroCommits:integer(e.zeroCommits,MAX_COUNT),
      rejected:integer(e.rejected,MAX_COUNT)});
  });
  if((s.pending===null)!==(recovery.pending===null))throw new RangeError('Mixed pending mismatch');
  let pending:MixedRecoveryState['pending']=null;
  if(s.pending!==null){
    record(s.pending);const {preserveSurvey,knownApproach}=s.pending,p=recovery.adaptive.pending!;
    if(typeof preserveSurvey!=='boolean'||typeof knownApproach!=='boolean'||
       preserveSurvey&&p.kind!=='feed'&&p.kind!=='drink'||
       knownApproach&&(p.kind!=='move'||p.search||!NEEDS.includes(p.goal as Need)||p.targetId===null))
      throw new RangeError('Invalid mixed pending');
    pending=Object.freeze({preserveSurvey,knownApproach});
  }
  return Object.freeze({version:1,recovery,needs:Object.freeze(needs),pending});
}
export function createMixedRecoveryState(id:number,tick=0):MixedRecoveryState{
  return restoreMixedRecoveryState({version:1,recovery:createSearchRecoveryState(id,tick),
    needs:NEEDS.map(goal=>({goal,neglected:0,surveyAttempts:0,approachMoves:0,positiveCommits:0,zeroCommits:0,rejected:0})),pending:null});
}
const need=(e:GoalEvaluation)=>NEEDS.includes(e.goal as Need);
const search=(e:GoalEvaluation)=>need(e)&&e.feasibility==='search-only'&&e.decision?.action.kind==='move';
const known=(e:GoalEvaluation)=>need(e)&&e.feasibility==='requestable'&&e.targetId!==null;
const coverage=(d:DiscoveryState)=>d.coverage.reduce((n,v)=>n+v,0);

/** Generic survey geometry is shared: relabeling a movement does not create
 * independent geographic evidence. Only local resource-specific opportunities,
 * actual approach requests and committed relief distinguish the two needs. */
export function decideMixedRecovery(input:MotivationInput,previous:MixedRecoveryState,discovery:DiscoveryState,
  overrides:Partial<MotivationConfig>={},recoveryOptions:Partial<RecoveryTuning>={},
  options:Partial<MixedTuning>={}):MixedRecoveryDecision{
  const s=restoreMixedRecoveryState(previous),t=createMixedTuning(options),c=createMotivationConfig(overrides);
  const old=decideSearchRecovery(input,s.recovery,discovery,c,recoveryOptions);
  const mixed=input.feeding!==undefined&&input.drinking!==undefined;
  const bases=old.base.evaluations;
  const needs=s.needs.map(e=>{
    const b=bases.find(v=>v.goal===e.goal)!;
    // Mandatory rest and capacity blockage do not accumulate eligible neglect.
    const neglected=b.urgency<URGENT?0:b.feasibility==='blocked'?e.neglected:Math.min(MAX_NEGLECT,e.neglected+1);
    return {...e,neglected};
  });
  const knownUrgent=bases.some(e=>known(e)&&e.urgency>=URGENT);
  const unknownUrgent=bases.some(e=>search(e)&&e.urgency>=URGENT);
  const paused=old.nextState.retryAt>input.observation.tick;
  const evaluations:readonly MixedEvaluation[]=Object.freeze(old.evaluations.map(e=>{
    const b=bases.find(v=>v.goal===e.goal)!;
    const opportunityBonus=mixed&&known(b)&&b.urgency>=URGENT&&e.score!==null?t.knownBonus:0;
    const neglectBonus=mixed&&known(b)&&b.urgency>=URGENT&&e.score!==null?
      t.neglectBonus*needs.find(v=>v.goal===b.goal)!.neglected/MAX_NEGLECT:0;
    // Restore only ordinary collection during a real shared pause, not an
    // adaptive rejection cooldown or a feasible urgent known resource route.
    const release=mixed&&t.pauseWork&&paused&&unknownUrgent&&!knownUrgent&&
      !bases.some(known)&&e.adjustment==='cargo-defer'&&e.blockedUntil===null&&b.score!==null;
    const workPenalty=Math.min(.24,.03*old.nextState.adaptive.evidence.find(v=>v.goal===e.goal)!.streak);
    return Object.freeze({...e,score:release?b.score!-workPenalty:e.score===null?null:e.score+opportunityBonus+neglectBonus,
      opportunityBonus,neglectBonus,pauseWorkReleased:release});
  }));
  let selected=old.selectedGoal,reason=old.reason;
  if(mixed&&old.reason!=='mandatory-rest'){
    const eligible=evaluations.filter(e=>e.score!==null&&e.score>0).sort((a,b)=>b.score!-a.score!);
    selected=eligible[0]?.goal??null;reason=selected?'recovery-best':'idle';
    const prior=s.recovery.adaptive.commitment,committed=eligible.find(e=>e.goal===prior.goal);
    if(selected&&committed&&selected!==committed.goal&&input.observation.tick-prior.sinceTick<c.maxCommitmentTicks&&
       eligible[0]!.score!-committed.score!<=c.switchMargin){selected=committed.goal;reason='persist';}
  }
  const chosen=bases.find(e=>e.goal===selected);
  let result=old;
  if(selected!==old.selectedGoal){
    // The old result is a pure proposal, not a committed action. Preserve its
    // observed evidence and timers, discard an unselected survey proposal.
    let decision=chosen?.decision??Object.freeze({intention:'No positive mixed goal',action:Object.freeze({kind:'idle' as const})});
    let discoveryState=discovery;
    const surveying=chosen!==undefined&&search(chosen);
    if(surveying){
      if(old.nextState.adaptive.pending?.search){decision=old.decision;discoveryState=old.discoveryState;}
      else {const proposal=planDiscovery(input.observation,input.memory,discovery);
        if(proposal.decision){decision=proposal.decision;discoveryState=proposal.nextState;}}
    }
    const prior=s.recovery.adaptive.commitment,tick=input.observation.tick;
    const commitment={version:1 as const,observerId:prior.observerId,lastTick:tick,goal:selected,
      sinceTick:selected!==null&&selected===prior.goal&&tick-prior.sinceTick<c.maxCommitmentTicks?prior.sinceTick:tick};
    const next=old.nextState;
    let sources=[...next.adaptive.sources],nutrition=next.nutrition;
    const id=chosen?.targetId??null;
    if(chosen?.goal==='obtain-water'&&id!==null&&!sources.some(v=>v.id===id)){
      const v=input.observation.waterSources?.find(v=>v.id===id)??input.memory.entries.find(e=>e.status!=='absent'&&e.value.kind==='water-source'&&e.value.id===id)?.value;
      if(v?.kind==='water-source')sources=[{id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:0},...sources].slice(0,MAX_STAMPS);
    }
    if(chosen?.goal==='obtain-food'&&id!==null&&nutrition&&!nutrition.sources.some(v=>v.id===id)){
      const v=input.observation.foodSources?.find(v=>v.id===id)??input.memory.entries.find(e=>e.status!=='absent'&&e.value.kind==='food-source'&&e.value.id===id)?.value;
      if(v?.kind==='food-source')nutrition={...nutrition,sources:[{id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:0},...nutrition.sources].slice(0,MAX_STAMPS)};
    }
    const action=decision.action;
    const adaptive=restoreAdaptiveState({...next.adaptive,commitment,sources,pending:{goal:selected,kind:action.kind,
      targetId:id,sequence:action.kind==='feed'||action.kind==='drink'?action.sequence:null,search:surveying}});
    const nextState=restoreSearchRecoveryState({...next,adaptive,...(nutrition?{nutrition}:{}),pending:{
      to:action.kind==='move'?action.to:null,
      survey:surveying?{coverage:coverage(discoveryState),target:discoveryState.target,distance:discoveryState.bestDistance}:null,
      returning:selected==='gather'&&evaluations.find(e=>e.goal===selected)?.adjustment==='cargo-return'}});
    result={...old,selectedGoal:selected,reason,decision,discoveryState,nextState};
  }
  const action=result.decision.action;
  const other=action.kind==='feed'?'obtain-water':action.kind==='drink'?'obtain-food':null;
  const preserveSurvey=mixed&&t.preserveOtherSurvey&&other!==null&&bases.some(e=>e.goal===other&&search(e)&&e.urgency>=URGENT);
  const knownApproach=chosen!==undefined&&known(chosen)&&action.kind==='move';
  return Object.freeze({...result,reason,evaluations,nextState:restoreMixedRecoveryState({
    version:1,recovery:result.nextState,needs,pending:{preserveSurvey,knownApproach}})});
}
export function resolveMixedRecoveryFeedback(state:MixedRecoveryState,feedback:SearchRecoveryFeedback):MixedRecoveryState{
  const s=restoreMixedRecoveryState(state),p=s.pending,request=s.recovery.adaptive.pending;
  if(!p||!request)throw new RangeError('Missing mixed pending feedback');
  let recovery=resolveSearchRecoveryFeedback(s.recovery,feedback);
  const relief=feedback.actual==='feed'?feedback.feed!.relief:feedback.actual==='drink'?feedback.drink!.relief:null;
  // A successful meal does not erase a still-urgent unknown water survey
  // episode, or vice versa. Neither action is geographic evidence.
  if(p.preserveSurvey&&relief!==null&&relief>0)recovery=restoreSearchRecoveryState({...recovery,
    surveyMoves:s.recovery.surveyMoves,stagnantMoves:s.recovery.stagnantMoves,retryAt:s.recovery.retryAt});
  const needs=s.needs.map(e=>{
    if(e.goal!==request.goal||feedback.actual==='rest')return e;
    return {...e,neglected:relief!==null&&relief>0?0:e.neglected,
      surveyAttempts:request.search?inc(e.surveyAttempts):e.surveyAttempts,
      approachMoves:p.knownApproach&&feedback.actual==='move'?inc(e.approachMoves):e.approachMoves,
      positiveCommits:relief!==null&&relief>0?inc(e.positiveCommits):e.positiveCommits,
      zeroCommits:relief===0?inc(e.zeroCommits):e.zeroCommits,
      rejected:feedback.actual==='rejected'?inc(e.rejected):e.rejected};
  });
  return restoreMixedRecoveryState({version:1,recovery,needs,pending:null});
}
