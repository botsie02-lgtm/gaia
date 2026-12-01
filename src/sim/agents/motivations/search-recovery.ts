/** Independent opt-in arbitration. No World or discovery internals are modified. */
import { decideAdaptiveAgent, createAdaptiveState, restoreAdaptiveState, resolveAdaptiveFeedback } from './adaptive.js';
import type { AdaptiveState, AdaptiveFeedback, AdaptiveDecision } from './adaptive.js';
import { createMotivationConfig } from './index.js';
import type { Goal, GoalState, GoalEvaluation, MotivationInput, MotivationConfig } from './index.js';
import { planDiscovery } from '../navigation/discovery.js';
import type { DiscoveryState } from '../navigation/discovery.js';
import type { Decision } from '../index.js';

type Point = Readonly<{x:number;y:number}>;
type SurveyStamp = Readonly<{coverage:number;target:number|null;distance:number}>;
export interface RecoveryTuning {
  readonly maxSurveyMoves:number;
  readonly stallLimit:number;
  readonly pauseTicks:number;
  readonly progressCredit:boolean;
  readonly cargoRecovery:boolean;
}
export const DEFAULT_SEARCH_RECOVERY:RecoveryTuning = Object.freeze({
  maxSurveyMoves:48,stallLimit:8,pauseTicks:6,progressCredit:true,cargoRecovery:true,
});
const MAX_RETURN=8;
const MAX_PAUSE=32;
const MAX_MOVES=128;
const MAX_COUNT=65535;
const MAX_COVERAGE=64*65535;
const MAX_FOOD_SOURCES=8;
const FOOD_RETRY_TICKS=6;
const integer=(v:unknown,min=0,max=Number.MAX_SAFE_INTEGER):number=>{
  if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError('Invalid recovery integer');
  return v;
};
const object=(v:unknown):void=>{
  if(!v||typeof v!=='object'||Array.isArray(v))throw new TypeError('Invalid recovery record');
};
const future=(t:number,n:number)=>Math.min(Number.MAX_SAFE_INTEGER,t+n);
const inc=(n:number)=>Math.min(MAX_COUNT,n+1);
export function createRecoveryTuning(options:Partial<RecoveryTuning>={}):RecoveryTuning{
  object(options);
  const {maxSurveyMoves,stallLimit,pauseTicks,progressCredit,cargoRecovery}={...DEFAULT_SEARCH_RECOVERY,...options};
  integer(maxSurveyMoves,1,MAX_MOVES);integer(stallLimit,1,MAX_MOVES);integer(pauseTicks,1,MAX_PAUSE);
  if(typeof progressCredit!=='boolean'||typeof cargoRecovery!=='boolean')throw new TypeError('Invalid recovery flags');
  return Object.freeze({maxSurveyMoves,stallLimit,pauseTicks,progressCredit,cargoRecovery});
}
/** Stable source IDs have immutable profiles in the current World contract.
 * Food stamps are separate from water, and never authorize movement. */
interface FoodStamp {
  readonly id:number;
  readonly x:number;
  readonly y:number;
  readonly availableKg:number;
  readonly retryAt:number;
}
interface FoodRecovery {
  readonly hadCapacity:boolean;
  readonly sources:readonly FoodStamp[];
}
/** Existing adaptive authority is retained for source rejection/receipt evidence.
 * These extra scalars concern opportunity cost and geographic progress only. */
export interface SearchRecoveryState {
  readonly version:1;
  readonly adaptive:AdaptiveState;
  /** Absent in water-only v1 snapshots; initialized only for registered feeding. */
  readonly nutrition?:FoodRecovery;
  readonly surveyMoves:number;
  readonly stagnantMoves:number;
  readonly retryAt:number;
  readonly returnMoves:number;
  readonly returnRetryAt:number;
  readonly novelSurveys:number;
  readonly approachingSurveys:number;
  readonly repeatedSurveys:number;
  readonly surveyAfterMove:Readonly<SurveyStamp & {to:Point}>|null;
  readonly pending:Readonly<{to:Point|null;survey:SurveyStamp|null;returning:boolean}>|null;
}
export interface SearchRecoveryFeedback extends AdaptiveFeedback {
  /** Actual endpoint from the executor boundary, required on a successful move. */
  readonly movedTo?:Point;
}
export interface RecoveryEvaluation {
  readonly goal:Goal;
  readonly baseScore:number|null;
  readonly score:number|null;
  readonly blockedUntil:number|null;
  readonly adjustment:'none'|'survey-cost'|'survey-pause'|'cargo-defer'|'cargo-return';
}
export interface SearchRecoveryDecision {
  readonly base:AdaptiveDecision['base'];
  readonly desiredGoal:Goal;
  readonly selectedGoal:Goal|null;
  readonly reason:'mandatory-rest'|'persist'|'recovery-best'|'idle';
  readonly evaluations:readonly RecoveryEvaluation[];
  readonly decision:Decision;
  readonly nextState:SearchRecoveryState;
  /** Commit only this returned discovery state; input has already ingested sight. */
  readonly discoveryState:DiscoveryState;
}
function copyStamp(s:SurveyStamp|null):SurveyStamp|null{
  if(s===null)return null;
  object(s);integer(s.coverage,0,MAX_COVERAGE);
  if(s.target!==null)integer(s.target,0,63);
  integer(s.distance);
  return Object.freeze({coverage:s.coverage,target:s.target,distance:s.distance});
}
function copyPoint(p:Point|null):Point|null{
  if(p===null)return null;
  object(p);integer(p.x);integer(p.y);return Object.freeze({x:p.x,y:p.y});
}
function restoreFoodRecovery(value:unknown,tick:number):FoodRecovery|undefined{
  if(value===undefined)return undefined;
  object(value);const n=value as FoodRecovery;
  if(typeof n.hadCapacity!=='boolean'||!Array.isArray(n.sources)||n.sources.length>MAX_FOOD_SOURCES)
    throw new RangeError('Invalid food recovery state');
  const ids=new Set<number>();
  const sources=n.sources.map(v=>{
    object(v);integer(v.id,1);integer(v.x);integer(v.y);
    integer(v.retryAt,0,future(tick,FOOD_RETRY_TICKS));
    if(typeof v.availableKg!=='number'||!Number.isSafeInteger(v.availableKg*1024)||v.availableKg<0||ids.has(v.id))
      throw new RangeError('Invalid food source stamp');
    ids.add(v.id);return Object.freeze({id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:v.retryAt});
  });
  return Object.freeze({hadCapacity:n.hadCapacity,sources:Object.freeze(sources)});
}
export function restoreSearchRecoveryState(value:unknown):SearchRecoveryState{
  object(value);const s=value as SearchRecoveryState;
  if(s.version!==1)throw new RangeError('Unknown recovery version');
  const adaptive=restoreAdaptiveState(s.adaptive);
  const nutrition=restoreFoodRecovery(s.nutrition,adaptive.lastTick);
  if(adaptive.pending?.kind==='feed'&&!nutrition?.sources.some(v=>v.id===adaptive.pending!.targetId))
    throw new RangeError('Pending feed requires its local source stamp');
  integer(s.surveyMoves,0,MAX_MOVES);integer(s.stagnantMoves,0,MAX_MOVES);
  integer(s.retryAt,0,future(adaptive.lastTick,MAX_PAUSE));
  integer(s.returnMoves,0,MAX_RETURN);integer(s.returnRetryAt,0,future(adaptive.lastTick,MAX_PAUSE));
  for(const n of [s.novelSurveys,s.approachingSurveys,s.repeatedSurveys])integer(n,0,MAX_COUNT);
  if((s.pending===null)!==(adaptive.pending===null))throw new RangeError('Mismatched recovery pending');
  const priorStamp=copyStamp(s.surveyAfterMove);
  const surveyAfterMove=priorStamp===null?null:Object.freeze({...priorStamp,to:copyPoint(s.surveyAfterMove!.to)!});
  if(surveyAfterMove!==null&&surveyAfterMove.to===null)throw new RangeError('Missing resolved survey endpoint');
  let pending:SearchRecoveryState['pending']=null;
  if(s.pending!==null){
    object(s.pending);
    const to=copyPoint(s.pending.to),survey=copyStamp(s.pending.survey),p=adaptive.pending!;
    if(typeof s.pending.returning!=='boolean'||(to!==null)!==(p.kind==='move')||
      (survey!==null)!==p.search||s.pending.returning&&p.goal!=='gather'||surveyAfterMove!==null)
      throw new RangeError('Invalid recovery pending shape');
    pending=Object.freeze({to,survey,returning:s.pending.returning});
  }
  return Object.freeze({version:1,adaptive,...(nutrition?{nutrition}:{}),surveyMoves:s.surveyMoves,stagnantMoves:s.stagnantMoves,
    retryAt:s.retryAt,returnMoves:s.returnMoves,returnRetryAt:s.returnRetryAt,
    novelSurveys:s.novelSurveys,approachingSurveys:s.approachingSurveys,repeatedSurveys:s.repeatedSurveys,
    surveyAfterMove,pending});
}
export function createSearchRecoveryState(id:number,tick=0):SearchRecoveryState{
  return restoreSearchRecoveryState({version:1,adaptive:createAdaptiveState(id,tick),surveyMoves:0,
    stagnantMoves:0,retryAt:0,returnMoves:0,returnRetryAt:0,novelSurveys:0,approachingSurveys:0,
    repeatedSurveys:0,surveyAfterMove:null,pending:null});
}
const coverage=(s:DiscoveryState)=>s.coverage.reduce((n,v)=>n+v,0);
const stamp=(s:DiscoveryState):SurveyStamp=>({coverage:coverage(s),target:s.target,distance:s.bestDistance});
const isSearch=(e:GoalEvaluation)=>e.feasibility==='search-only'&&e.decision?.action.kind==='move';
const isReturn=(e:GoalEvaluation)=>e.goal==='gather'&&
 (e.decision?.action.kind==='deliver'||e.decision?.action.kind==='move'&&e.decision.intention.startsWith('Return to hub #'));
const isCollection=(e:GoalEvaluation)=>e.goal==='gather'&&
 (e.decision?.action.kind==='harvest'||e.decision?.action.kind==='move'&&e.decision.intention.startsWith('Gather '));

/** Input discovery is the genuine observation-updated state for this tick.
 * Its coverage delta is conservative approximate sight, never proof of a resource.
 * Progress is attributed only to the immediately preceding resolved survey move. */
export function decideSearchRecovery(input:MotivationInput,previous:SearchRecoveryState,
  discovery:DiscoveryState,overrides:Partial<MotivationConfig>={},options:Partial<RecoveryTuning>={}):SearchRecoveryDecision{
  const s=restoreSearchRecoveryState(previous),o=input.observation,c=createMotivationConfig(overrides),
    tuning=createRecoveryTuning(options);
  if(s.pending||s.adaptive.observerId!==o.observer.id||o.tick!==s.adaptive.lastTick+1||
     discovery.observerId!==o.observer.id||discovery.tick!==o.tick||
     discovery.width!==input.policy.width||discovery.height!==input.policy.height||
     discovery.lastPosition?.x!==o.observer.x||discovery.lastPosition?.y!==o.observer.y)
    throw new RangeError('Recovery requires consecutive resolved individual observations');
  // The merged adaptive authority handles water stamps and both receipt kinds.
  // Retain food rejection evidence separately, without editing observation/memory.
  let nutrition=s.nutrition;
  let adaptiveInput=s.adaptive,policyInput=input;
  if(input.feeding){
    const f=input.feeding,capacity=f.freeCapacityKg>=f.doseKg;
    const reopened=capacity&&nutrition?.hadCapacity===false;
    let foodSources=[...(nutrition?.sources??[])],discoveries=0;
    for(const v of [...(o.foodSources??[])].sort((a,b)=>a.id-b.id)){
      const old=foodSources.find(x=>x.id===v.id);
      const changed=!old||old.x!==v.x||old.y!==v.y||old.availableKg!==v.availableKg;
      if(changed&&capacity&&v.biologicalProfileId===f.biologicalProfileId&&v.availableKg>=f.doseKg)discoveries++;
      foodSources=[{id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:changed?0:old!.retryAt},
        ...foodSources.filter(x=>x.id!==v.id)].slice(0,MAX_FOOD_SOURCES);
    }
    if(reopened)foodSources=foodSources.map(v=>({...v,retryAt:0}));
    nutrition={hadCapacity:capacity,sources:foodSources};
    if(discoveries||reopened)adaptiveInput=restoreAdaptiveState({...s.adaptive,
      evidence:s.adaptive.evidence.map(e=>e.goal==='obtain-food'?{...e,
        discoveries:Math.min(MAX_COUNT,e.discoveries+discoveries),streak:0,retryAt:0}:e)});
    const excluded=new Set(foodSources.filter(v=>v.retryAt>o.tick).map(v=>v.id));
    if(excluded.size)policyInput={...input,observation:{...o,
      ...(o.foodSources?{foodSources:o.foodSources.filter(v=>!excluded.has(v.id))}:{})},
      memory:{...input.memory,entries:input.memory.entries.filter(e=>e.value.kind!=='food-source'||!excluded.has(e.value.id))}};
  }
  // Reuse existing adaptive validation, current-source correction and exclusion.
  const old=decideAdaptiveAgent(policyInput,adaptiveInput,c);
  const base=old.base;
  let {surveyMoves,stagnantMoves,retryAt,returnMoves,returnRetryAt,novelSurveys,approachingSurveys,repeatedSurveys}=s;
  if(s.surveyAfterMove){
    const p=s.surveyAfterMove,now=coverage(discovery);
    if(now<p.coverage)throw new RangeError('Discovery coverage regressed');
    // A later position changed by another mechanism cannot be attributed to
    // this survey action. Do not grant geographic progress credit for it.
    const matched=p.to.x===o.observer.x&&p.to.y===o.observer.y;
    const novel=matched&&now>p.coverage;
    const approach=matched&&p.target!==null&&p.target===discovery.target&&discovery.bestDistance<p.distance;
    if(novel)novelSurveys=inc(novelSurveys);
    else if(approach)approachingSurveys=inc(approachingSurveys);
    else repeatedSurveys=inc(repeatedSurveys);
    stagnantMoves=tuning.progressCredit&&(novel||approach)?0:Math.min(MAX_MOVES,stagnantMoves+1);
  }
  if(retryAt!==0&&o.tick>=retryAt){retryAt=0;surveyMoves=0;stagnantMoves=0;}
  if(retryAt===0&&(surveyMoves>=tuning.maxSurveyMoves||stagnantMoves>=tuning.stallLimit))
    retryAt=future(o.tick,tuning.pauseTicks);
  if(returnRetryAt!==0&&o.tick>=returnRetryAt){returnRetryAt=0;returnMoves=0;}
  if(returnMoves>=MAX_RETURN&&returnRetryAt===0)returnRetryAt=future(o.tick,tuning.pauseTicks);
  const needs=base.evaluations.filter(e=>e.goal==='obtain-water'||e.goal==='obtain-food');
  const urgentSearch=needs.some(e=>e.urgency>=.55&&isSearch(e));
  const knownSurvival=needs.some(e=>e.feasibility==='requestable');
  const cargo=input.own.cargo.wood+input.own.cargo.stone;
  const cooling=retryAt>o.tick;
  const evaluations=Object.freeze(base.evaluations.map((e):RecoveryEvaluation=>{
    const a=old.evaluations.find(x=>x.goal===e.goal)!;
    let score=a.score,blockedUntil=a.blockedUntil,adjustment:RecoveryEvaluation['adjustment']='none';
    if(isSearch(e)){
      // Replace only the old no-relief search budget, never source exclusions,
      // capacity constraints or known-target arbitration.
      score=cooling||e.score===null?null:e.score-Math.min(.24,.03*stagnantMoves);
      blockedUntil=cooling?retryAt:null;adjustment=cooling?'survey-pause':'survey-cost';
    }
    if(tuning.cargoRecovery&&urgentSearch&&isCollection(e)){
      score=null;adjustment='cargo-defer';
    }
    if(tuning.cargoRecovery&&urgentSearch&&!knownSurvival&&isReturn(e)&&cargo>0&&
      a.score!==null&&returnRetryAt<=o.tick&&(cooling||e.decision?.action.kind==='deliver')){
      // Only a real known return opportunity. Never invent a hub or drop cargo.
      score=Math.max(a.score,.72);adjustment='cargo-return';
    }
    return Object.freeze({goal:e.goal,baseScore:e.score,score,blockedUntil,adjustment});
  }));
  const eligible=evaluations.filter(e=>e.score!==null&&e.score>0).sort((a,b)=>b.score!-a.score!);
  let selected=eligible[0]?.goal??null;
  let reason:SearchRecoveryDecision['reason']=selected?'recovery-best':'idle';
  const prior=s.adaptive.commitment,active=o.tick-prior.sinceTick<c.maxCommitmentTicks;
  const committed=eligible.find(e=>e.goal===prior.goal);
  if(old.reason==='mandatory-rest'){selected='rest';reason='mandatory-rest';}
  else if(selected&&committed&&active&&selected!==committed.goal&&eligible[0]!.score!-committed.score!<=c.switchMargin){
    selected=committed.goal;reason='persist';
  }
  const chosen=base.evaluations.find(e=>e.goal===selected);
  let decision=chosen?.decision??Object.freeze({intention:'No positive recovery goal',action:Object.freeze({kind:'idle' as const})});
  let discoveryState=discovery;
  const search=chosen!==undefined&&isSearch(chosen);
  if(search){
    const proposal=planDiscovery(o,input.memory,discovery);
    if(proposal.decision){decision=proposal.decision;discoveryState=proposal.nextState;}
  }
  const commitment:GoalState={version:1,observerId:o.observer.id,lastTick:o.tick,goal:selected,
    sinceTick:active&&selected!==null&&selected===prior.goal?prior.sinceTick:o.tick};
  let sources=[...old.nextState.sources];
  if(chosen?.goal==='obtain-water'&&chosen.targetId!==null&&!sources.some(v=>v.id===chosen.targetId)){
    const v=o.waterSources?.find(v=>v.id===chosen.targetId)??input.memory.entries.find(e=>
      e.status!=='absent'&&e.value.kind==='water-source'&&e.value.id===chosen.targetId)?.value;
    if(v?.kind==='water-source')sources=[{id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:0},...sources].slice(0,8);
  }
  if(nutrition&&chosen?.goal==='obtain-food'&&chosen.targetId!==null&&
      !nutrition.sources.some(v=>v.id===chosen.targetId)){
    const v=o.foodSources?.find(v=>v.id===chosen.targetId)??input.memory.entries.find(e=>
      e.status!=='absent'&&e.value.kind==='food-source'&&e.value.id===chosen.targetId)?.value;
    if(v?.kind==='food-source')nutrition={...nutrition,sources:[{id:v.id,x:v.x,y:v.y,
      availableKg:v.availableKg,retryAt:0},...nutrition.sources].slice(0,MAX_FOOD_SOURCES)};
  }
  const adaptive=restoreAdaptiveState({...old.nextState,commitment,sources,pending:{
    goal:selected,kind:decision.action.kind,targetId:chosen?.targetId??null,
    sequence:decision.action.kind==='drink'||decision.action.kind==='feed'?decision.action.sequence:null,search,
  }});
  const nextState=restoreSearchRecoveryState({version:1,adaptive,...(nutrition?{nutrition}:{}),surveyMoves,stagnantMoves,retryAt,
    returnMoves,returnRetryAt,novelSurveys,approachingSurveys,repeatedSurveys,surveyAfterMove:null,
    pending:{to:decision.action.kind==='move'?decision.action.to:null,survey:search?stamp(discoveryState):null,
      returning:chosen!==undefined&&isReturn(chosen)&&evaluations.find(e=>e.goal===selected)?.adjustment==='cargo-return'}});
  return Object.freeze({base,desiredGoal:base.desiredGoal,selectedGoal:selected,reason,evaluations,decision,nextState,discoveryState});
}
/** Commit actual outcome once. Geographic evidence arrives at next observation;
 * neither successful movement nor estimated novel edges are biological relief. */
export function resolveSearchRecoveryFeedback(state:SearchRecoveryState,feedback:SearchRecoveryFeedback):SearchRecoveryState{
  const s=restoreSearchRecoveryState(state),p=s.pending;
  if(!p)throw new RangeError('Missing recovery request');
  if(feedback.actual==='move'){
    if(!p.to||!feedback.movedTo||p.to.x!==feedback.movedTo.x||p.to.y!==feedback.movedTo.y)
      throw new RangeError('Movement endpoint differs from selected request');
  }else if(feedback.movedTo!==undefined)throw new RangeError('Non-movement feedback has endpoint');
  const adaptive=resolveAdaptiveFeedback(s.adaptive,feedback);
  let {surveyMoves,stagnantMoves,retryAt,returnMoves,returnRetryAt}=s;
  let surveyAfterMove:SearchRecoveryState['surveyAfterMove']=null;
  if(p.survey&&feedback.actual!=='rest'){
    surveyMoves=Math.min(MAX_MOVES,surveyMoves+1);
    if(feedback.actual==='move')surveyAfterMove={...p.survey,to:p.to!};
    else stagnantMoves=Math.min(MAX_MOVES,stagnantMoves+1);
  }
  // Actual positive relief from either authority ends the shared survey episode.
  // A committed zero-relief feed advances only the real physical sequence;
  // merged adaptive feedback records it as unsuccessful, not rejected.
  if(feedback.actual==='drink'&&feedback.drink!.relief>0||feedback.actual==='feed'&&feedback.feed!.relief>0){
    surveyMoves=0;stagnantMoves=0;retryAt=0;
  }
  const nutrition=s.nutrition&&feedback.actual==='rejected'&&s.adaptive.pending!.kind==='feed'?
    {...s.nutrition,sources:s.nutrition.sources.map(v=>v.id===s.adaptive.pending!.targetId?
      {...v,retryAt:future(adaptive.lastTick,FOOD_RETRY_TICKS)}:v)}:s.nutrition;
  if(feedback.actual==='deliver'){returnMoves=0;returnRetryAt=0;}
  else if(p.returning&&feedback.actual!=='rest')returnMoves=Math.min(MAX_RETURN,returnMoves+1);
  return restoreSearchRecoveryState({...s,adaptive,...(nutrition?{nutrition}:{}),surveyMoves,stagnantMoves,retryAt,
    returnMoves,returnRetryAt,surveyAfterMove,pending:null});
}
