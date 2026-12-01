import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld, executeAgentAction} from '../.sim-test/world.js';
import {completeAgentTick} from '../.sim-test/world-biology.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {decideMotivatedAgent} from '../.sim-test/agents/motivations/index.js';
import {createAdaptiveState, restoreAdaptiveState, decideAdaptiveAgent, resolveAdaptiveFeedback} from '../.sim-test/agents/motivations/adaptive.js';

const options = {agentMode:'motivated',resourceMode:'physical',biology:true,
  perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,eventCapacity:1};
const thirsty = {hunger:0,thirst:.95,fatigue:0,condition:1};
const wet = (massKg=.5, bodyCapacityKg=1, x=27, y=16) => createWorld(42,{...options,
  biology:{initial:thirsty},drinking:{sources:[{x,y,massKg,temperatureC:20}],doseKg:.5,
    bodyCapacityKg,thirstReliefPerKg:1.6}});
const place = (a,p) => Object.assign(a,{x:p.x,y:p.y,energy:100,resting:false});
const local = (w,a,range=w.perceptionRange) => {
  const observation=observeAgent(w,a.id,{range});
  return {observation,memory:a.memory.update(observation),own:{energy:a.energy,resting:a.resting,cargo:{...a.cargo}},
    biology:a.biology,biologyConfig:w.biology.config,policy:{width:w.width,height:w.height,cargoLimit:3},
    ...(w.drinking?{drinking:individualDrinking(w,a)}:{})};
};
const project = (o, action) => {
  if(o.drinking){
    assert.equal(o.drinking.agentId,o.agentId);
    assert.equal(o.drinking.sourceOwnerId,'deposit:'+action.targetId);
    assert.equal(o.drinking.sequence,action.sequence);
  }
  return {agentId:o.agentId,tick:o.tick,requested:o.requested,actual:o.kind,status:o.status,
    ...(o.drinking?{drink:{targetId:Number(o.drinking.sourceOwnerId.slice('deposit:'.length)),
      sequence:o.drinking.sequence,relief:o.drinking.thirstRelief}}:{})};
};
const finish = (w,a,r) => {
  const o=executeAgentAction(w,a,r.decision.action);
  completeAgentTick(w,a,o);
  return {outcome:o,state:resolveAdaptiveFeedback(r.nextState,project(o,r.decision.action))};
};
const ev=(s,g='obtain-water')=>s.evidence.find(e=>e.goal===g);
const score=(r,g='obtain-water')=>r.evaluations.find(e=>e.goal===g);

test('real committed drink counts actual relief once; full reservoir blocks further requests',()=>{
  const w=wet(.5,.5),a=w.agents[0],source=w.waterSources[0];
  place(a,source);w.tick=1;
  const r=decideAdaptiveAgent(local(w,a),createAdaptiveState(a.id));
  assert.equal(r.decision.action.kind,'drink');assert.equal(r.decision.action.sequence,1);
  assert.equal(ev(r.nextState).discoveries,1);
  const {outcome,state}=finish(w,a,r);
  assert.equal(outcome.kind,'drink');assert.ok(outcome.drinking.thirstRelief>0);
  assert.equal(ev(state).successes,1);assert.equal(ev(state).unsuccessful,0);
  assert.equal(source.availableKg,0);assert.equal(w.consumption.reservoirMassKg(a.id),.5);
  assert.throws(()=>resolveAdaptiveFeedback(state,project(outcome,r.decision.action)));
  w.tick=2;const next=decideAdaptiveAgent(local(w,a),state);
  assert.equal(next.base.evaluations[0].feasibility,'blocked');
  assert.notEqual(next.decision.action.kind,'drink');
  assert.deepEqual(restoreAdaptiveState(JSON.parse(JSON.stringify(next.nextState))),next.nextState);
});

test('contested source uses real rejection, excludes exhausted evidence without hidden lookup',()=>{
  const w=wet(),[a,b]=w.agents,source=w.waterSources[0];
  for(const agent of [a,b])place(agent,source);
  w.tick=1;
  const ra=decideAdaptiveAgent(local(w,a),createAdaptiveState(a.id));
  const rb=decideAdaptiveAgent(local(w,b),createAdaptiveState(b.id));
  assert.equal(ra.decision.action.kind,'drink');assert.equal(rb.decision.action.kind,'drink');
  const aa=finish(w,a,ra),bb=finish(w,b,rb);
  assert.equal(aa.outcome.kind,'drink');assert.equal(bb.outcome.kind,'rejected');
  assert.equal(ev(bb.state).rejected,1);assert.equal(ev(bb.state).successes,0);
  assert.equal(w.consumption.reservoirMassKg(b.id),0);
  w.tick=2;const next=decideAdaptiveAgent(local(w,b),bb.state);
  assert.equal(next.base.evaluations[0].targetId,null);
  assert.notEqual(next.decision.action.kind,'drink');
  assert.equal(next.nextState.sources.find(s=>s.id===source.id).availableKg,0);
});

test('unchanged rejected source temporarily excluded, changed observed quantity reopens it',()=>{
  const w=wet(2),a=w.agents[0],source=w.waterSources[0];
  place(a,source);w.tick=1;const input=local(w,a);
  const r=decideAdaptiveAgent(input,createAdaptiveState(a.id));
  // An actual invalid-proximity rejection after planning (privileged test perturbation).
  place(a,{x:source.x-1,y:source.y});
  const rejected=finish(w,a,r);assert.equal(rejected.outcome.kind,'rejected');
  place(a,source);w.tick=2;const next=decideAdaptiveAgent(local(w,a),rejected.state);
  assert.notEqual(next.decision.action.kind,'drink');
  assert.equal(next.nextState.sources.find(s=>s.id===source.id).retryAt,7);
  const done=finish(w,a,next);
  // Another registered individual really consumes one dose, changing local evidence.
  const b=w.agents[1];place(b,source);
  const other=executeAgentAction(w,b,{kind:'drink',targetId:source.id,sequence:1});
  assert.equal(other.kind,'drink');assert.equal(source.availableKg,1.5);
  place(a,source);w.tick=3;const recovered=decideAdaptiveAgent(local(w,a),done.state);
  assert.equal(recovered.decision.action.kind,'drink');
  assert.equal(recovered.nextState.sources.find(s=>s.id===source.id).retryAt,0);
  assert.equal(ev(recovered.nextState).discoveries,2);
});

test('unknown search movements consume budget without relief; new local source interrupts cooldown',()=>{
  const w=wet(2,1,30,17),a=w.agents[0],source=w.waterSources[0];
  place(a,{x:26,y:17});
  let state=createAdaptiveState(a.id);
  // Isolated controller fixture: no execution of movement, so use actual rejected
  // moves by turning the requested tile into water after the observation.
  let failures=0;
  for(let tick=1;tick<=8;tick++){
    w.tick=tick;place(a,{x:26,y:17});
    const r=decideAdaptiveAgent(local(w,a),state);
    assert.equal(r.selectedGoal,'obtain-water');
    assert.equal(r.decision.action.kind,'move');
    const to=r.decision.action.to, i=to.y*w.width+to.x, old=w.terrain[i];
    w.terrain[i]='water';const done=finish(w,a,r);w.terrain[i]=old;
    assert.equal(done.outcome.kind,'rejected');state=done.state;failures++;
  }
  assert.equal(ev(state).rejected,failures);
  assert.equal(ev(state).retryAt,20);assert.equal(ev(state).successes,0);
  assert.equal(state.searchRetryAt,20);
  w.tick=9;
  const paused=decideAdaptiveAgent(local(w,a),state);
  assert.equal(paused.desiredGoal,'obtain-water');
  assert.equal(paused.base.evaluations[0].opportunity,'unknown');
  assert.equal(score(paused,'obtain-water').blockedUntil,20);
  assert.equal(score(paused,'obtain-food').blockedUntil,20);
  assert.ok(!['obtain-water','obtain-food'].includes(paused.selectedGoal));
  const alternative=finish(w,a,paused);
  w.tick=10;place(a,source);
  const found=decideAdaptiveAgent(local(w,a),alternative.state);
  assert.equal(found.desiredGoal,'obtain-water');assert.equal(found.decision.action.kind,'drink');
  assert.equal(ev(found.nextState).retryAt,0);assert.equal(ev(found.nextState).discoveries,1);
});

test('full capacity and later changed own capacity affect feasibility without changing urgency',()=>{
  const w=wet(2),a=w.agents[0];place(a,w.waterSources[0]);w.tick=1;
  const input=local(w,a);
  // Hypothetical permitted internal capacity snapshots, not a real excretion mechanism.
  const full=decideAdaptiveAgent({...input,drinking:{...input.drinking,freeCapacityKg:0}},createAdaptiveState(a.id));
  assert.equal(full.desiredGoal,'obtain-water');assert.equal(full.base.evaluations[0].feasibility,'blocked');
  const outcome=finish(w,a,full);
  w.tick=2;place(a,w.waterSources[0]);const reopened=decideAdaptiveAgent(local(w,a),outcome.state);
  assert.equal(reopened.desiredGoal,'obtain-water');assert.equal(reopened.decision.action.kind,'drink');
});

test('feedback identity, chronology, requested action and receipt shape fail closed',()=>{
  const w=wet(),a=w.agents[0];place(a,w.waterSources[0]);w.tick=1;
  const input=local(w,a),r=decideAdaptiveAgent(input,createAdaptiveState(a.id));
  const f={agentId:a.id,tick:1,requested:'drink',actual:'rejected',status:'failed'};
  for(const bad of [{...f,agentId:a.id+1},{...f,tick:0},{...f,requested:'move'},
    {...f,status:'succeeded'},{...f,drink:{targetId:r.decision.action.targetId,sequence:1,relief:.5}},
    {...f,actual:'drink',status:'succeeded'}, {...f,actual:'drink',status:'succeeded',drink:{targetId:999,sequence:1,relief:.5}}])
    assert.throws(()=>resolveAdaptiveFeedback(r.nextState,bad));
  assert.throws(()=>decideAdaptiveAgent({...input,observation:{...input.observation,tick:2}},r.nextState));
  assert.throws(()=>restoreAdaptiveState({...r.nextState,sources:Array(9).fill(r.nextState.sources[0])}));
  assert.throws(()=>restoreAdaptiveState({...r.nextState,evidence:[]}));
  assert.deepEqual(r,decideAdaptiveAgent(input,createAdaptiveState(a.id)));
});

test('hidden water quantities and coordinates cannot change immediate adaptive decisions',()=>{
  const a=wet(2,1,30,17),b=wet(8,1,22,18);
  for(const w of [a,b]){place(w.agents[0],{x:26,y:15});w.tick=1;}
  const ai=local(a,a.agents[0]),bi=local(b,b.agents[0]);
  assert.equal(ai.observation.waterSources.length,0);assert.deepEqual(ai,bi);
  assert.deepEqual(decideAdaptiveAgent(ai,createAdaptiveState(a.agents[0].id)),
    decideAdaptiveAgent(bi,createAdaptiveState(b.agents[0].id)));
});

function pairedController(adaptive, ticks=1000){
  // Matched decision-only controller with actual World action and biology
  // execution; no stepWorld, construction, hearth or thermal phase.
  const w=createWorld(7,options);w.agents=w.agents.slice(0,3);
  let states=w.agents.map(a=>createAdaptiveState(a.id)), commitments=w.agents.map(a=>a.goalState);
  const stats={waterSearchMoves:0,foodSearchMoves:0,deliveries:0,lastDeliveryTick:0,
    maxFullRun:0,rest:0,harvest:0,otherMoves:0,rejected:0,zeroConditionTicks:0,firstZeroConditionTick:null,desiredWater:0};
  const full=[0,0,0];
  for(let tick=1;tick<=ticks;tick++){
    w.tick=tick;
    const plans=w.agents.map((a,i)=>{
      const input=local(w,a);
      return adaptive?decideAdaptiveAgent(input,states[i]):
        decideMotivatedAgent({...input,previous:commitments[i]});
    });
    for(let i=0;i<w.agents.length;i++){
      const a=w.agents[i],r=plans[i];
      const cargo=a.cargo.wood+a.cargo.stone;
      const outcome=executeAgentAction(w,a,r.decision.action);completeAgentTick(w,a,outcome);
      if(adaptive)states[i]=resolveAdaptiveFeedback(r.nextState,project(outcome,r.decision.action));
      else commitments[i]=r.nextState;
      if(r.desiredGoal==='obtain-water')stats.desiredWater++;
      if(outcome.kind==='move'){
        if(r.selectedGoal==='obtain-water')stats.waterSearchMoves++;
        else if(r.selectedGoal==='obtain-food')stats.foodSearchMoves++;
        else stats.otherMoves++;
      }else if(outcome.kind==='deliver'){stats.deliveries+=cargo;stats.lastDeliveryTick=tick;}
      else if(outcome.kind==='harvest')stats.harvest++;
      else if(outcome.kind==='rest')stats.rest++;
      else if(outcome.kind==='rejected')stats.rejected++;
      full[i]=a.cargo.wood+a.cargo.stone===3?full[i]+1:0;
      stats.maxFullRun=Math.max(stats.maxFullRun,full[i]);
      if(a.biology.condition===0){stats.zeroConditionTicks++;stats.firstZeroConditionTick??=tick;}
      assert.ok(a.biology.thirst>=0&&a.biology.thirst<=1);
    }
    w.deposits=w.deposits.filter(d=>d.amount>0);
  }
  return {...stats,final:w.agents.map(a=>({id:a.id,biology:a.biology,cargo:a.cargo})),
    ...(adaptive?{evidence:states.map(s=>s.evidence)}:{})};
}
test('paired 1000-tick controller measures real outcomes, no unsupported relief, repeatability',()=>{
  const baseline=pairedController(false),adaptive=pairedController(true);
  assert.deepEqual(adaptive,pairedController(true));
  assert.ok(adaptive.waterSearchMoves+adaptive.foodSearchMoves<baseline.waterSearchMoves+baseline.foodSearchMoves);
  assert.ok(adaptive.desiredWater>0);
  assert.ok(adaptive.rest>0);
  for(const r of [baseline,adaptive])for(const a of r.final)assert.equal(a.biology.thirst,1);
  console.log('GAIA_ADAPTIVE_COMPARISON '+JSON.stringify({baseline,adaptive}));
});

test('known-target travel is not relief, and stale positive source is corrected by observed exhaustion',()=>{
  const w=wet(),[a,b]=w.agents,source=w.waterSources[0];
  place(a,{x:source.x-1,y:source.y});w.tick=1;
  const first=decideAdaptiveAgent(local(w,a),createAdaptiveState(a.id));
  assert.equal(first.base.evaluations[0].targetId,source.id);
  assert.equal(first.decision.action.kind,'move');
  const done=finish(w,a,first);
  assert.equal(done.outcome.kind,'move');assert.equal(ev(done.state).successes,0);
  assert.equal(ev(done.state).unsuccessful,1);
  place(b,source);
  assert.equal(executeAgentAction(w,b,{kind:'drink',targetId:source.id,sequence:1}).kind,'drink');
  place(a,{x:source.x-3,y:source.y});w.tick=2;
  const remembered=decideAdaptiveAgent(local(w,a),done.state);
  assert.equal(remembered.base.evaluations[0].opportunity,'remembered');
  assert.equal(remembered.base.evaluations[0].targetId,source.id);
  const moved=finish(w,a,remembered);
  place(a,{x:source.x-2,y:source.y});w.tick=3;
  const corrected=decideAdaptiveAgent(local(w,a),moved.state);
  assert.equal(corrected.base.evaluations[0].targetId,null);
  assert.notEqual(corrected.decision.action.kind,'drink');
});
function discoveryController(adaptive){
  const w=wet(2,1),a=w.agents[0];
  let state=createAdaptiveState(a.id),commitment=a.goalState;
  const stats={firstSeen:null,firstDrink:null,firstReconsidered:null,drinks:0,massKg:0,relief:0,searchMoves:0};
  for(let tick=1;tick<=24;tick++){
    w.tick=tick;const input=local(w,a);
    if(input.observation.waterSources.some(v=>v.availableKg>=.5))stats.firstSeen??=tick;
    const r=adaptive?decideAdaptiveAgent(input,state):decideMotivatedAgent({...input,previous:commitment});
    const o=executeAgentAction(w,a,r.decision.action);completeAgentTick(w,a,o);
    if(adaptive)state=resolveAdaptiveFeedback(r.nextState,project(o,r.decision.action));else commitment=r.nextState;
    if(o.kind==='move'&&r.selectedGoal==='obtain-water'&&r.decision.intention.startsWith('Explore'))stats.searchMoves++;
    if(o.kind==='drink'){stats.firstDrink??=tick;stats.drinks++;stats.massKg+=o.drinking.massKg;stats.relief+=o.drinking.thirstRelief;}
    else if(stats.firstDrink!==null&&r.selectedGoal!=='obtain-water')stats.firstReconsidered??=tick;
  }
  assert.equal(w.consumption.reservoirMassKg(a.id),stats.massKg);
  assert.equal(w.waterSources[0].availableKg+stats.massKg,2);
  return {...stats,final:a.biology};
}
test('paired drinking-enabled controller records actual autonomous discovery and relief',()=>{
  const baseline=discoveryController(false),adaptive=discoveryController(true);
  assert.deepEqual(adaptive,discoveryController(true));
  assert.ok(baseline.drinks>0&&adaptive.drinks>0);
  assert.ok(adaptive.firstSeen<=adaptive.firstDrink);
  assert.ok(adaptive.firstReconsidered>adaptive.firstDrink);
  console.log('GAIA_ADAPTIVE_DRINK '+JSON.stringify({baseline,adaptive}));
});
