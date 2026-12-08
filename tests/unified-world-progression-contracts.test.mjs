import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,executeAgentAction,snapshot} from '../.sim-test/world.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {createDiscoveryState,observeDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {createSearchRecoveryState,decideSearchRecovery,restoreSearchRecoveryState,resolveSearchRecoveryFeedback} from '../.sim-test/agents/motivations/search-recovery.js';

// TEST ONLY. A deliberately narrow conditional proposal validator; not a
// production adapter, not physiology, no publication to the live agent.
function narrow(input,prior,observed,plan,to,approvedHeadroom){
 const a=plan.nextState.adaptive.pending,p=plan.nextState.pending,o=input.observation;
 const blocked=plan.base.evaluations.some(e=>
  ['obtain-water','obtain-food','rest'].includes(e.goal)&&e.urgency>=.55||
  ['obtain-water','obtain-food'].includes(e.goal)&&e.feasibility==='requestable'||
  e.goal==='gather'&&e.decision?.action.kind==='deliver');
 if(approvedHeadroom!==true||blocked||input.own.resting||input.own.energy<=12||
  input.own.cargo.wood+input.own.cargo.stone>0||
  ![null,'explore'].includes(prior.adaptive.commitment.goal)||
  prior.pending||plan.selectedGoal!=='explore'||plan.decision.action.kind!=='move'||
  a.goal!=='explore'||a.kind!=='move'||a.targetId!==null||a.sequence!==null||a.search||
  p.survey!==null||p.returning||plan.discoveryState!==observed||
  plan.nextState.adaptive.observerId!==o.observer.id||plan.nextState.adaptive.lastTick!==o.tick||
  !Number.isSafeInteger(to.x)||!Number.isSafeInteger(to.y)||
  Math.abs(to.x-o.observer.x)+Math.abs(to.y-o.observer.y)!==1||
  !o.terrain.some(t=>t.x===to.x&&t.y===to.y&&t.terrain!=='water'))
  return null;
 const endpoint=Object.freeze({...to});
 return Object.freeze({action:Object.freeze({kind:'move',to:endpoint}),
  state:restoreSearchRecoveryState({...plan.nextState,pending:{...p,to:endpoint}})});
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
   const selected=narrow(input,prior,observed,plan,to,true);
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
 console.log('GAIA_WORLD_PROGRESSION_ADAPTER',JSON.stringify({agentId:a.id,baseline:plan.decision.action.to,actual:f.to,feedback:actual,surveyCredit:false}));
});
test('narrow conditional contract delegates on absent headroom, survival, rest, cargo, foreign or nonlocal candidates',()=>{
 const f=fixture(),{input,prior,observed,plan,to}=f;
 const attempt=(i=input,p=prior,r=plan,d=to,h=true)=>narrow(i,p,observed,r,d,h);
 assert.ok(attempt());
 assert.equal(attempt(input,prior,plan,to,false),null);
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
