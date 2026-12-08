import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,executeAgentAction,snapshot} from '../.sim-test/world.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {createDiscoveryState,observeDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {createSearchRecoveryState,decideSearchRecovery,restoreSearchRecoveryState,resolveSearchRecoveryFeedback} from '../.sim-test/agents/motivations/search-recovery.js';

// Detached test contract. Not an implemented World adapter or a physiological
// assessment. Production must derive the selection-neutral fields inside
// Intelligence's policy, rather than expose an arbitrary snapshot rewrite.
const scope='fixture-world-42';
const equalPoint=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y;
function neutralExplore(input,prior,observed,plan){
 const a=plan.nextState.adaptive.pending,p=plan.nextState.pending,o=input.observation;
 const blocked=plan.base.evaluations.some(e=>
  ['obtain-water','obtain-food','rest'].includes(e.goal)&&e.urgency>=.55||
  ['obtain-water','obtain-food'].includes(e.goal)&&e.feasibility==='requestable'||
  e.goal==='gather'&&e.decision?.action.kind==='deliver');
 if(blocked||input.own.resting||input.own.energy<=12||
  input.own.cargo.wood+input.own.cargo.stone>0||
  ![null,'explore'].includes(prior.adaptive.commitment.goal)||
  prior.pending||plan.selectedGoal!=='explore'||plan.decision.action.kind!=='move'||
  !a||!p||a.goal!=='explore'||a.kind!=='move'||a.targetId!==null||a.sequence!==null||a.search||
  p.survey!==null||p.returning||!equalPoint(p.to,plan.decision.action.to)||plan.discoveryState!==observed||
  plan.nextState.adaptive.observerId!==o.observer.id||plan.nextState.adaptive.lastTick!==o.tick||
  prior.adaptive.observerId!==o.observer.id||prior.adaptive.lastTick+1!==o.tick||
  observed.observerId!==o.observer.id||observed.tick!==o.tick||
  plan.nextState.surveyAfterMove!==null)
  return null;
 // In the narrow explore branch no target/sequence/search/return is inserted.
 // Extract observation-dependent facts and remove BOTH pending records and
 // selection-dependent commitment. Preserve genuine reconciled prior survey.
 const {pending:_pending,adaptive,...recoveryFacts}=plan.nextState;
 const {pending:_adaptivePending,commitment:_commitment,...adaptiveFacts}=adaptive;
 const commitment={version:1,observerId:o.observer.id,lastTick:o.tick,goal:'explore',
  sinceTick:prior.adaptive.commitment.goal==='explore'&&o.tick-prior.adaptive.commitment.sinceTick<6
   ?prior.adaptive.commitment.sinceTick:o.tick};
 // Six is the existing default maxCommitmentTicks in this fixture, not a
 // production policy constant. Compare against baseline before accepting.
 const finalize=to=>restoreSearchRecoveryState({...recoveryFacts,
  adaptive:{...adaptiveFacts,commitment,pending:{goal:'explore',kind:'move',targetId:null,sequence:null,search:false}},
  pending:{to:{x:to.x,y:to.y},survey:null,returning:false}});
 assert.deepEqual(finalize(plan.decision.action.to),plan.nextState,'unchanged selection must reproduce baseline');
 return {finalize,discovery:observed};
}
// Interface double only: deliberately NOT Biology #93 or approval. A trusted
// future World adapter calls assessInvestigationHeadroom on actual paired
// authorities and binds its result to this exact selection boundary.
function assessmentRequest(input,to,revision=0){
 const o=input.observation;
 return Object.freeze({worldScope:scope,agentId:o.observer.id,tick:o.tick,
  request:Object.freeze({kind:'move',to:Object.freeze({...to})}),
  observation:o,physiology:input.biology,config:input.biologyConfig,
  revision,startMs:(o.tick-1)*1000,durationMs:1000,
  turnoverThroughMs:(o.tick-1)*1000,provisioningThroughMs:(o.tick-1)*1000});
}
function assessmentDouble(q){
 // Structural double of the result/envelope, NOT a numerical assessment.
 // Tests bind the exact request object; no true/false approval parameter.
 return {boundary:q,result:{kind:'isolated-investigation-headroom',executable:false,
  agentId:q.agentId,tick:q.tick,revision:q.revision,observed:q.physiology,
  eligibleForOptionalInvestigation:true,interruptInvestigation:false,blockers:[],
  metabolicEnergyCreditedJ:0,physiologicalRelief:0}};
}
function narrow(input,prior,observed,plan,to,assess=assessmentDouble){
 const neutral=neutralExplore(input,prior,observed,plan),o=input.observation;
 if(!neutral||!Number.isSafeInteger(to.x)||!Number.isSafeInteger(to.y)||
  Math.abs(to.x-o.observer.x)+Math.abs(to.y-o.observer.y)!==1||
  !o.terrain.some(t=>t.x===to.x&&t.y===to.y&&t.terrain!=='water'))return null;
 const boundary=assessmentRequest(input,to),assessment=assess(boundary),r=assessment?.result;
 if(assessment?.boundary!==boundary||r?.kind!=='isolated-investigation-headroom'||r.executable!==false||
  r.agentId!==boundary.agentId||r.tick!==boundary.tick||r.revision!==boundary.revision||
  r.observed!==boundary.physiology||r.eligibleForOptionalInvestigation!==true||
  r.interruptInvestigation!==false||!Array.isArray(r.blockers)||r.blockers.length!==0||
  r.metabolicEnergyCreditedJ!==0||r.physiologicalRelief!==0)return null;
 return Object.freeze({action:boundary.request,state:neutral.finalize(to),discovery:neutral.discovery,boundary});
}
function fixture(){
 const w=createWorld(42,{agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:0,fatigue:0,condition:1}},perceptionRange:2});
 // Detached one-observation fixture, no stepWorld; choose a real passable
 // starting tile and a real alternative adjacent move from local observation.
 for(const a of w.agents){
  w.tick=1;
  const observation=observeAgent(w,a.id,{range:w.perceptionRange});
  const memory=a.memory.update(observation),prior=createSearchRecoveryState(a.id);
  const observed=observeDiscovery(createDiscoveryState(a.id,w),observation);
  const input={observation,memory,own:{energy:a.energy,resting:a.resting,cargo:{...a.cargo}},
   biology:a.biology,biologyConfig:w.biology.config,policy:{width:w.width,height:w.height,cargoLimit:3}};
  const plan=decideSearchRecovery(input,prior,observed,{gatherUrgency:0,exploreUrgency:1});
  if(plan.decision.action.kind!=='move')continue;
  const old=plan.decision.action.to;
  for(const t of observation.terrain){
   const to={x:t.x,y:t.y};
   if(to.x===old.x&&to.y===old.y)continue;
   const selected=narrow(input,prior,observed,plan,to);
   if(selected)return {w,a,input,prior,observed,plan,to,selected};
  }
 }
 throw Error('No positive ordinary-explore control');
}
const feedback=(f,actual='move')=>({agentId:f.a.id,tick:1,requested:'move',actual,status:actual==='rejected'?'failed':'succeeded',...(actual==='move'?{movedTo:f.to}:{})});
test('actual merged recovery planner rejects same-kind alternate endpoint; isolated narrow control binds actual executor outcome',()=>{
 const f=fixture(),{w,a,plan,selected}=f,before=snapshot(w),memory=a.memory.snapshot();
 const original=JSON.stringify(plan.nextState);
 assert.throws(()=>resolveSearchRecoveryFeedback(plan.nextState,feedback(f)),/Movement endpoint differs/);
 assert.equal(snapshot(w),before);
 const outcome=executeAgentAction(w,a,selected.action);
 assert.equal(outcome.kind,'move');assert.equal(outcome.requested,'move');assert.deepEqual({x:a.x,y:a.y},f.to);
 const actual={agentId:a.id,tick:outcome.tick,requested:outcome.requested,actual:outcome.kind,status:outcome.status,movedTo:{x:a.x,y:a.y}};
 const done=resolveSearchRecoveryFeedback(selected.state,actual);
 assert.equal(done.pending,null);assert.equal(done.adaptive.pending,null);
 assert.equal(done.surveyAfterMove,null);
 assert.equal(done.surveyMoves,selected.state.surveyMoves);
 assert.equal(done.returnMoves,selected.state.returnMoves);
 assert.equal(JSON.stringify(plan.nextState),original);
 assert.deepEqual(a.memory.snapshot(),memory);
 assert.throws(()=>resolveSearchRecoveryFeedback(done,actual),/Missing recovery request/);
 console.log('GAIA_WORLD_PROGRESSION_EXISTING_EXECUTOR',JSON.stringify({agentId:a.id,baseline:plan.decision.action.to,actual:f.to,feedback:actual,surveyCredit:false,headroom:'interface-double-only',liveWorld:false}));
});
test('narrow conditional contract delegates on absent headroom, survival, rest, cargo, foreign or nonlocal candidates',()=>{
 const f=fixture(),{input,prior,observed,plan,to}=f;
 const attempt=(i=input,p=prior,r=plan,d=to,assess=assessmentDouble)=>narrow(i,p,observed,r,d,assess);
 assert.ok(attempt());
 assert.equal(attempt(input,prior,plan,to,()=>null),null);
 for(const own of [{...input.own,resting:true},{...input.own,energy:12},{...input.own,cargo:{wood:1,stone:0}}])
  assert.equal(attempt({...input,own}),null);
 assert.equal(attempt(input,{...prior,adaptive:{...prior.adaptive,commitment:{...prior.adaptive.commitment,goal:'obtain-water'}}}),null);
 for(const goal of ['obtain-water','obtain-food','rest','gather',null])assert.equal(attempt(input,prior,{...plan,selectedGoal:goal}),null);
 const urgent={...plan,base:{...plan.base,evaluations:plan.base.evaluations.map(e=>e.goal==='obtain-water'?{...e,urgency:.55,feasibility:'blocked'}:e)}};
 assert.equal(attempt(input,prior,urgent),null);
 const known={...plan,base:{...plan.base,evaluations:plan.base.evaluations.map(e=>e.goal==='obtain-food'?{...e,feasibility:'requestable'}:e)}};
 assert.equal(attempt(input,prior,known),null);
 assert.equal(attempt(input,prior,plan,{x:to.x+100,y:to.y}),null);
 assert.equal(attempt({...input,observation:{...input.observation,observer:{...input.observation.observer,id:999}}}),null);
 assert.equal(attempt(input,prior,{...plan,discoveryState:{...observed}}),null);
});
test('selected rejected and forced-rest feedback are not survey credit, nor successful investigation',()=>{
 const f=fixture();
 for(const actual of ['rejected','rest']){
  const done=resolveSearchRecoveryFeedback(f.selected.state,feedback(f,actual));
  assert.equal(done.pending,null);assert.equal(done.surveyAfterMove,null);
  assert.equal(done.surveyMoves,f.selected.state.surveyMoves);
  assert.equal(done.returnMoves,f.selected.state.returnMoves);
  assert.throws(()=>resolveSearchRecoveryFeedback(done,feedback(f,actual)),/Missing recovery request/);
 }
 assert.throws(()=>resolveSearchRecoveryFeedback(f.selected.state,{...feedback(f),requested:'idle'}),/mismatched pending/);
 assert.throws(()=>resolveSearchRecoveryFeedback(f.selected.state,{...feedback(f),tick:2}),/mismatched pending/);
});
test('selection-neutral explore finalization reproduces unchanged pending state and preserves all nonselection facts',()=>{
 const {input,prior,observed,plan,to,selected}=fixture();
 const neutral=neutralExplore(input,prior,observed,plan);
 assert.deepEqual(neutral.finalize(plan.decision.action.to),plan.nextState);
 assert.deepEqual(selected.state.adaptive,plan.nextState.adaptive);
 const {pending:oldPending,...oldFacts}=plan.nextState;
 const {pending:newPending,...newFacts}=selected.state;
 assert.deepEqual(newFacts,oldFacts);
 assert.deepEqual(newPending,{to,survey:null,returning:false});
 assert.equal(selected.discovery,observed);
 // No fabricated survey/return or second commitment can qualify.
 for(const pending of [{...oldPending,returning:true},{...oldPending,survey:{coverage:0,target:null,distance:0}}])
  assert.equal(neutralExplore(input,prior,observed,{...plan,nextState:{...plan.nextState,pending}}),null);
});
test('headroom interface requires fresh bound assessment, explicit veto and zero relief; unexpected errors propagate',()=>{
 const {input,prior,observed,plan,to}=fixture();
 const select=assess=>narrow(input,prior,observed,plan,to,assess);
 let seen,calls=0;
 assert.ok(select(q=>{calls++;seen=q;return assessmentDouble(q);}));
 assert.equal(calls,1);
 // Same revision/owner/tick is insufficient: previous selection identity is stale.
 assert.equal(select(()=>assessmentDouble(seen)),null);
 for(const patch of [{agentId:999},{tick:2},{revision:1},{observed:{...input.biology}},
  {eligibleForOptionalInvestigation:false,interruptInvestigation:true,blockers:['body-water-floor']},
  {blockers:['projected-body-water-floor']},{executable:true},{physiologicalRelief:.1},{metabolicEnergyCreditedJ:1}]){
  assert.equal(select(q=>{const a=assessmentDouble(q);return {...a,result:{...a.result,...patch}};}),null);
 }
 assert.throws(()=>select(()=>{throw Error('unexpected assessment failure');}),/unexpected assessment failure/);
});
// Detached ticket oracle, not the ICCC predictor. Only actual matched movement
// results can bind an attempted ticket; source label needs next observation.
function issue(boundary,sequence,family,target){
 assert.ok(Number.isSafeInteger(sequence)&&sequence>0);
 assert.ok(['local-move','source-recheck'].includes(family));
 return Object.freeze({worldScope:boundary.worldScope,agentId:boundary.agentId,tick:boundary.tick,
  sequence,request:boundary.request,family,target:target?Object.freeze({...target}):null,status:'selected'});
}
function bind(ticket,identity,actual){
 assert.equal(ticket.status,'selected');
 assert.deepEqual(identity,{worldScope:ticket.worldScope,agentId:ticket.agentId,tick:ticket.tick,sequence:ticket.sequence,request:ticket.request});
 assert.equal(actual.agentId,ticket.agentId);assert.equal(actual.tick,ticket.tick);assert.equal(actual.requested,'move');
 if(actual.actual==='move'){assert.equal(actual.status,'succeeded');assert.deepEqual(actual.movedTo,ticket.request.to);}
 else {assert.ok(['rejected','rest'].includes(actual.actual));assert.equal(actual.status,actual.actual==='rejected'?'failed':'succeeded');assert.equal(actual.movedTo,undefined);}
 return Object.freeze({...ticket,status:actual.actual==='move'?'awaiting-observation':'closed',
  actual:Object.freeze({...actual}),label:ticket.family==='local-move'&&actual.actual!=='rest'?actual.actual==='move'?'committed':'rejected':null});
}
function reconcile(ticket,worldScope,o){
 assert.equal(ticket.status,'awaiting-observation');
 if(worldScope!==ticket.worldScope||o.observer.id!==ticket.agentId||o.tick!==ticket.tick+1||
  !equalPoint(o.observer,ticket.actual.movedTo))
  return {...ticket,status:'closed',sourceLabel:null,censored:true};
 const target=ticket.target;
 if(ticket.family!=='source-recheck')return {...ticket,status:'closed',sourceLabel:null,censored:false};
 if(!target||!o.terrain.some(t=>equalPoint(t,target)))return {...ticket,status:'closed',sourceLabel:null,censored:true};
 const sources=target.kind==='water-source'?o.waterSources:o.foodSources;
 // Missing projection or an unsupported profile is not evidence of absence.
 if(!Array.isArray(sources))return {...ticket,status:'closed',sourceLabel:null,censored:true};
 const found=sources.find(s=>s.id===target.id&&equalPoint(s,target));
 if(found&&target.kind==='food-source'&&found.biologicalProfileId!==target.profileId)
  return {...ticket,status:'closed',sourceLabel:null,censored:true};
 return {...ticket,status:'closed',sourceLabel:!found?'id-not-at-checked-tile':
  found.availableKg>=target.doseKg?'eligible-full-dose':'eligible-subdose',censored:false};
}
const identity=t=>({worldScope:t.worldScope,agentId:t.agentId,tick:t.tick,sequence:t.sequence,request:t.request});
test('actual executor ticket binds once and next normal observation is distinct from movement evidence',()=>{
 const f=fixture(),{w,a,selected}=f;
 const ticket=issue(selected.boundary,1,'local-move');
 const outcome=executeAgentAction(w,a,selected.action);
 const actual={agentId:a.id,tick:outcome.tick,requested:outcome.requested,actual:outcome.kind,status:outcome.status,movedTo:{x:a.x,y:a.y}};
 const bound=bind(ticket,identity(ticket),actual);
 assert.equal(bound.label,'committed');assert.equal(bound.status,'awaiting-observation');
 assert.throws(()=>bind(bound,identity(ticket),actual));
 assert.throws(()=>bind(ticket,{...identity(ticket),worldScope:'other'},actual));
 assert.throws(()=>bind(ticket,{...identity(ticket),sequence:2},actual));
 assert.throws(()=>bind(ticket,identity(ticket),{...actual,movedTo:{x:999,y:0}}));
 w.tick=2;const o=observeAgent(w,a.id,{range:w.perceptionRange});
 a.memory.update(o);
 const closed=reconcile(bound,scope,o);
 assert.equal(closed.status,'closed');assert.equal(closed.label,'committed');assert.equal(closed.sourceLabel,null);
 assert.throws(()=>reconcile(closed,scope,o));
 assert.equal(reconcile(bound,'other',o).censored,true);
 assert.equal(reconcile(bound,scope,{...o,tick:3}).censored,true);
 console.log('GAIA_WORLD_PROGRESSION_EXISTING_TICKET',JSON.stringify({agentId:a.id,selectedTick:ticket.tick,observedTick:o.tick,actual:outcome.kind,label:closed.label,sourceLabel:null,liveWorld:false}));
});
test('synthetic ticket censoring distinguishes matched move rejection, forced rest, visibility and absent source projection',()=>{
 const f=fixture(),b=f.selected.boundary;
 const local=issue(b,1,'local-move'),target={kind:'water-source',id:8,...f.to,doseKg:.25};
 const source=issue(b,2,'source-recheck',target);
 for(const actual of ['rejected','rest']){
  assert.equal(bind(local,identity(local),feedback(f,actual)).label,actual==='rejected'?'rejected':null);
  assert.equal(bind(source,identity(source),feedback(f,actual)).label,null);
  assert.equal(bind(source,identity(source),feedback(f,actual)).status,'closed');
 }
 const bound=bind(source,identity(source),feedback(f));
 const o={tick:2,observer:{id:f.a.id,...f.to},terrain:[{...f.to,terrain:'grass'}],waterSources:[]};
 assert.equal(reconcile(bound,scope,o).sourceLabel,'id-not-at-checked-tile');
 assert.equal(reconcile(bound,scope,{...o,terrain:[]}).censored,true);
 assert.equal(reconcile(bound,scope,{...o,waterSources:undefined}).censored,true);
 for(const [availableKg,label] of [[.5,'eligible-full-dose'],[.125,'eligible-subdose']])
  assert.equal(reconcile(bound,scope,{...o,waterSources:[{...target,availableKg}]}).sourceLabel,label);
 assert.equal(reconcile(bound,scope,{...o,observer:{id:999,...f.to}}).censored,true);
 assert.equal(reconcile(bound,scope,{...o,observer:{id:f.a.id,x:999,y:999}}).censored,true);
});
// Synthetic chronology oracle, no physical executor, receipt or new cursor.
// Checks an abstract *proposed* stage sequence; not a production scheduler.
const order=['action','turnover','provisioning','formation','residual-transport','biology','feedback'];
function verifyTrace(rows,ids,startRevision=0){
 const sorted=[...ids].sort((a,b)=>a-b);
 assert.equal(new Set(sorted).size,sorted.length);
 const expected=[...sorted.map(agentId=>({agentId,stage:'plan'})),
  ...sorted.flatMap(agentId=>order.map(stage=>({agentId,stage}))),
  {agentId:null,stage:'environment'},{agentId:null,stage:'completed'},{agentId:null,stage:'maintenance'},{agentId:null,stage:'ready'}];
 let revision=startRevision,completed=false,failed=false;
 const prefix=[];
 for(const [i,r] of rows.entries()){
  assert.ok(!failed,'work after failure');
  assert.deepEqual({agentId:r.agentId,stage:r.stage},expected[i]);
  assert.equal(r.before,revision,'stale revision');
  if(r.status==='committed'||r.status==='postcommit-fault'){
   assert.equal(r.after,revision+1);assert.equal(r.receipt,true);
   revision=r.after;prefix.push([r.agentId,r.stage,revision]);
  }else{
   assert.ok(['no-op','boundary','rejected'].includes(r.status));
   assert.equal(r.after,revision);assert.equal(r.receipt,false);
  }
  if(['formation','residual-transport'].includes(r.stage)){
   assert.equal(r.start,0);assert.equal(r.end,1000);
   assert.equal(r.cursor,r.status==='rejected'?0:1000);
  }
  if(r.stage==='completed')completed=true;
  if(['rejected','postcommit-fault'].includes(r.status))failed=true;
 }
 assert.ok(failed||rows.length===expected.length,'incomplete trace');
 return {revision,completed,failed,prefix};
}
function trace(){
 let revision=0;
 return [...[2,7].map(agentId=>({agentId,stage:'plan'})),...[2,7].flatMap(agentId=>order.map(stage=>({agentId,stage}))),
  ...['environment','completed','maintenance','ready'].map(stage=>({agentId:null,stage}))].map(r=>{
   const commit=r.stage==='formation'&&r.agentId===2;
   return {...r,before:revision,after:commit?++revision:revision,receipt:commit,status:commit?'committed':
    ['formation','residual-transport'].includes(r.stage)?'no-op':'boundary',
    ...(['formation','residual-transport'].includes(r.stage)?{start:0,end:1000,cursor:1000}:{})};
 });
}
test('synthetic all-individual planning, stable order, fresh revisions and no-op completion',()=>{
 const rows=trace(),r=verifyTrace(rows,[7,2]);
 assert.deepEqual(r,{revision:1,completed:true,failed:false,prefix:[[2,'formation',1]]});
 assert.deepEqual(r,verifyTrace(rows,[2,7]));
 const swapped=structuredClone(rows);[swapped[0],swapped[2]]=[swapped[2],swapped[0]];
 assert.throws(()=>verifyTrace(swapped,[2,7]));
 const stale=structuredClone(rows);stale.find(r=>r.stage==='residual-transport').before=0;
 assert.throws(()=>verifyTrace(stale,[2,7]),/stale revision/);
 const noOp=structuredClone(rows);noOp.find(r=>r.stage==='formation'&&r.agentId===7).cursor=0;
 assert.throws(()=>verifyTrace(noOp,[2,7]));
});
test('synthetic later transaction rejection preserves committed prefix and prevents completion or replay',()=>{
 const rows=trace(),idx=rows.findIndex(r=>r.stage==='formation'&&r.agentId===7);
 const rejected={...rows[idx],status:'rejected',cursor:0};
 const prefix=[...rows.slice(0,idx),rejected];
 assert.deepEqual(verifyTrace(prefix,[2,7]),{revision:1,completed:false,failed:true,prefix:[[2,'formation',1]]});
 assert.throws(()=>verifyTrace([...prefix,...rows.slice(idx+1)],[2,7]),/work after failure/);
});
test('synthetic postcommit publication fault and post-completion maintenance failure preserve different boundaries',()=>{
 const rows=trace(),i=rows.findIndex(r=>r.stage==='formation'&&r.agentId===2);
 assert.deepEqual(verifyTrace([...rows.slice(0,i),{...rows[i],status:'postcommit-fault'}],[2,7]),
  {revision:1,completed:false,failed:true,prefix:[[2,'formation',1]]});
 const j=rows.findIndex(r=>r.stage==='maintenance');
 assert.deepEqual(verifyTrace([...rows.slice(0,j),{...rows[j],status:'rejected'}],[2,7]),
  {revision:1,completed:true,failed:true,prefix:[[2,'formation',1]]});
});
