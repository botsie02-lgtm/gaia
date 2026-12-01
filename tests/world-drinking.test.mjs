import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, snapshot, executeAgentAction } from '../.sim-test/world.js';
import { advanceBiology } from '../.sim-test/biology/index.js';
import { PhysicalConsumption } from '../.sim-test/biology/consumption/index.js';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { observeAgent } from '../.sim-test/perception/index.js';
import { AgentMemory } from '../.sim-test/memory/index.js';
import { decideMotivatedAgent } from '../.sim-test/agents/motivations/index.js';
import { captureConsumption, inspectConsumptionBoundary, auditDrinkingBoundary } from '../.sim-test/diagnostics/consumption-audit.js';
import { runMotivatedAudit } from '../.sim-test/diagnostics/motivated-audit.js';
const source={x:27,y:16,massKg:20,temperatureC:20};
const drinking={sources:[source],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6};
const options={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
  drinking,perceptionRange:2,tickDurationSeconds:60};
const create=(overrides={})=>createWorld(42,{...options,...overrides});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10, a+' != '+b);
const place=(a,s)=>Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
const body=(w,a)=>w.consumption.getBody(a.id);
const request=(w,a,sequence=body(w,a).lastSequence+1)=>({kind:'drink',targetId:w.waterSources[0].id,sequence});
const totals=w=>{
 const samples=w.physicalInventory.snapshot().samples, mass={};
 for(const s of samples)mass[s.materialId]=(mass[s.materialId]??0)+s.massKg;
 return {mass,energy:samples.reduce((n,s)=>n+sensibleEnergyJ(s),0)};
};
// Explicit live owner registry, independent of sample ownership claims.
const registry=w=>({owners:[
 {ownerId:'hub:'+w.hub.id,role:'other'},
 ...w.deposits.map(d=>({ownerId:'deposit:'+d.id,role:'other'})),
 ...w.structures.map(s=>({ownerId:'structure:'+s.id,role:'other'})),
 ...w.agents.map(a=>({ownerId:'agent:'+a.id,role:'other'})),
 ...w.waterSources.map(s=>({ownerId:'deposit:'+s.id,role:'source'})),
 ...w.agents.map(a=>({ownerId:'body-water:'+a.id,role:'body-water'})),
]});
const capture=w=>captureConsumption(w.physicalInventory,w.consumption);
const ownerMass=(state,owner)=>state.inventory.samples.filter(s=>s.ownerId===owner&&s.materialId==='water').reduce((n,s)=>n+s.massKg,0);
function checkCompletedTick(w,before){
 const after=capture(w), reports=inspectConsumptionBoundary(after,registry(w));
 const events=w.history.query({kind:'biology.drunk',fromTick:w.tick,toTick:w.tick});
 const receipts=[];
 for(const a of w.agents){
  const old=before.consumption.bodies.find(b=>b.agentId===a.id), now=body(w,a), o=a.lastOutcome;
  assert.equal(o.tick,w.tick);assert.equal(o.agentId,a.id);
  assert.equal(o.requested,a.decision.action.kind);
  const related=events.filter(e=>e.actorId===a.id);
  let expected=old.physiology, kg=0;
  if(o.kind==='drink'){
   const r=o.drinking;assert.ok(r);assert.equal(o.status,'succeeded');
   assert.equal(a.decision.action.kind,'drink');
   assert.equal(r.agentId,a.id);assert.equal(r.sequence,old.lastSequence+1);
   assert.equal(r.sequence,a.decision.action.sequence);
   assert.equal(r.sourceOwnerId,'deposit:'+a.decision.action.targetId);
   assert.equal(r.reservoirOwnerId,old.reservoirOwnerId);
   assert.equal(r.massKg,w.drinking.doseKg);kg=r.massKg;
   const mapped=Math.min(1,kg*old.config.thirstReliefPerKg);
   expected={...expected,thirst:Math.max(0,expected.thirst-mapped)};
   assert.equal(r.mappedRelief,mapped);
   assert.equal(r.thirstRelief,old.physiology.thirst-expected.thirst);
   assert.deepEqual(r.physiology,expected);
   assert.equal(related.length,1);
   assert.equal(related[0].targetId,a.decision.action.targetId);
   assert.equal(related[0].details.sequence,r.sequence);
   assert.equal(related[0].details.massKg,kg);
   assert.equal(related[0].details.inventoryRevision,r.inventoryRevision);
   assert.equal(related[0].details.sourceOwnerId,r.sourceOwnerId);
   assert.equal(related[0].details.reservoirOwnerId,r.reservoirOwnerId);
   assert.equal(related[0].details.thirstRelief,r.thirstRelief);
   assert.deepEqual(related[0].details.movements,r.movements);
   assert.equal(r.movements.reduce((n,m)=>n+m.massKg,0),kg);
   for(const m of r.movements){
    const original=before.inventory.samples.find(s=>s.sampleId===m.sourceSampleId);
    const transferred=after.inventory.samples.find(s=>s.sampleId===m.transferredSampleId);
    assert.equal(original.ownerId,r.sourceOwnerId);
    assert.equal(transferred.ownerId,r.reservoirOwnerId);
    assert.equal(transferred.materialId,'water');assert.equal(transferred.phase,'liquid');
    assert.equal(transferred.temperatureC,original.temperatureC);assert.equal(transferred.massKg,m.massKg);
   }
   assert.equal(now.lastSequence,old.lastSequence+1);receipts.push(r);
  }else{
   assert.equal(o.drinking,undefined);assert.equal(related.length,0);
   assert.equal(now.lastSequence,old.lastSequence);
  }
  assert.equal(ownerMass(after,old.reservoirOwnerId)-ownerMass(before,old.reservoirOwnerId),kg);
  const activity=['move','harvest','deliver'].includes(o.kind)?
   {kind:'exertion',status:'succeeded',intensity:w.biology.exertion[o.kind]}:
   o.kind==='rest'?{kind:'rest',status:'succeeded'}:{kind:'idle',status:o.status};
  assert.deepEqual(a.biology,advanceBiology(expected,w.tickDurationSeconds,activity,w.biology.config));
  assert.equal(a.biology,now.physiology);
 }
 assert.equal(events.length,receipts.length);
 assert.equal(new Set(receipts.map(r=>r.inventoryRevision)).size,receipts.length);
 for(const s of w.waterSources){
  const owner='deposit:'+s.id;
  assert.equal(ownerMass(before,owner)-ownerMass(after,owner),
   receipts.filter(r=>r.sourceOwnerId===owner).reduce((n,r)=>n+r.massKg,0));
 }
 return {after,reports,receipts};
}
test('drinking is explicit, validated and has one physiology authority',()=>{
 assert.throws(()=>create({resourceMode:'legacy'}));assert.throws(()=>create({biology:false}));
 assert.throws(()=>create({agentMode:'knowledge'}));
 for(const s of [{...source,x:-1},{...source,massKg:.1},{...source,temperatureC:Infinity}])
  assert.throws(()=>create({drinking:{...drinking,sources:[s]}}));
 const w=create(),a=w.agents[0];assert.equal(a.biology,body(w,a).physiology);
 assert.throws(()=>{a.biology={...a.biology,thirst:0};});
 assert.throws(()=>{w.waterSources[0].availableKg=100;});
 assert.equal(w.consumption.reservoirMassKg(a.id),0);
 assert.equal(w.waterSources[0].availableKg,20);assert.equal(a.cargo.wood+a.cargo.stone,0);
 const off=create({drinking:false}), omitted=createWorld(42,{...options,drinking:undefined});
 stepWorld(off);stepWorld(omitted);assert.equal(snapshot(off),snapshot(omitted));
 assert.equal(off.consumption,undefined);assert.equal(off.agents[0].observation.waterSources,undefined);
});
test('autonomous discovery, approach, physical drink, and reconsideration reproduce with conservation',()=>{
 const a=create({thermal:true}),b=create({thermal:true});const first=a.agents[0], initial=totals(a);
 const trace=[];let saw=false,drank=false,reconsidered=false,maxError=0,commits=0;
 const initialAudit=inspectConsumptionBoundary(capture(a),registry(a));
 assert.equal(observeAgent(a,first.id,{range:2}).waterSources.length,0);
 for(let tick=1;tick<=40;tick++){
  const pre=first.biology, p={x:first.x,y:first.y}, before=capture(a), wasReconsidered=reconsidered;
  stepWorld(a);stepWorld(b);
  const checked=checkCompletedTick(a,before);commits+=checked.receipts.length;
  assert.deepEqual(checked.reports.massByMaterialKg,initialAudit.massByMaterialKg);
  assert.ok(Math.abs(checked.reports.sensibleEnergyJ-initialAudit.sensibleEnergyJ)/initialAudit.sensibleEnergyJ<1e-12);
  const o=first.lastOutcome, m=first.motivation;
  if(first.observation.waterSources.length)saw=true;
  if(o.kind==='drink'&&!drank){
   assert.ok(saw);assert.ok(o.drinking.thirstRelief>0);assert.equal(o.drinking.sequence,1);
   assert.deepEqual(first.biology,advanceBiology(o.drinking.physiology,60,{kind:'idle',status:'succeeded'},a.biology.config));
   assert.ok(first.biology.thirst<pre.thirst);drank=true;
  }else if(drank&&m.selectedGoal!=='obtain-water')reconsidered=true;
  if(!wasReconsidered)trace.push({tick,from:p,to:{x:first.x,y:first.y},visible:first.observation.waterSources.map(s=>s.id),
   desired:m.desiredGoal,selected:m.selectedGoal,opportunity:m.evaluations[0].opportunity,
   intention:first.decision.intention,outcome:o.kind,thirstBefore:pre.thirst,
   thirstAfterRelief:o.drinking?.physiology.thirst??null,actualRelief:o.drinking?.thirstRelief??0,
   committedKg:o.drinking?.massKg??0,thirstAfter:first.biology.thirst,
   sourceKg:a.waterSources[0].availableKg,bodyKg:a.consumption.reservoirMassKg(first.id),sequence:body(a,first).lastSequence});
  const t=totals(a);assert.deepEqual(t.mass,initial.mass);maxError=Math.max(maxError,Math.abs(t.energy-initial.energy));
  assert.ok(maxError/initial.energy<1e-12);
  assert.equal(a.waterSources[0].availableKg+a.agents.reduce((n,x)=>n+a.consumption.reservoirMassKg(x.id),0),20);
 }
 assert.ok(saw&&drank&&reconsidered,JSON.stringify(trace));assert.equal(snapshot(a),snapshot(b));
 assert.equal(commits,a.agents.reduce((n,x)=>n+body(a,x).lastSequence,0));
 assert.equal(commits,a.history.query({kind:'biology.drunk'}).length);
 console.log('GAIA_AUTONOMOUS_DRINK '+JSON.stringify({agentId:first.id,trace,commits,initialMass:initial.mass,finalMass:totals(a).mass,maxErrorJ:maxError,
  finalSourceKg:a.waterSources[0].availableKg,retainedKg:a.agents.reduce((n,x)=>n+a.consumption.reservoirMassKg(x.id),0)}));
});
test('hidden source coordinates and masses are not available to arbitration',()=>{
 const a=create({drinking:{...drinking,sources:[{...source,x:30,y:17}]}}),
 b=create({drinking:{...drinking,sources:[{...source,x:22,y:18,massKg:8}]}});
 // Use equal local position where both sources are out of range.
 for(const w of [a,b])place(w.agents[0],{x:26,y:15});
 stepWorld(a);stepWorld(b);
 assert.equal(a.agents[0].observation.waterSources.length,0);assert.equal(b.agents[0].observation.waterSources.length,0);
 assert.deepEqual(a.agents[0].motivation,b.agents[0].motivation);
 assert.deepEqual(a.agents[0].decision,b.agents[0].decision);
});
test('remembered source is routed via known terrain and current exhaustion overrides old quantity',()=>{
 const w=create(),a=w.agents[0],s=w.waterSources[0];place(a,s);
 let o=observeAgent(w,a.id,{range:6});a.memory.update(o);
 place(a,{x:s.x-2,y:s.y});w.tick=1;o=observeAgent(w,a.id,{range:1});let memory=a.memory.update(o);
 assert.equal(o.waterSources.length,0);
 const entry=a.memory.query({kind:'water-source'})[0];assert.equal(entry.status,'stale');
 const input={observation:o,memory,own:{energy:a.energy,resting:false,cargo:a.cargo},biology:a.biology,
  policy:{width:w.width,height:w.height,cargoLimit:3},drinking:{doseKg:.5,freeCapacityKg:1,sequence:1}};
 const result=decideMotivatedAgent(input);assert.equal(result.evaluations[0].opportunity,'remembered');
 assert.equal(result.decision.action.kind,'move');assert.equal(result.decision.action.to.x,s.x-1);
 const restored=AgentMemory.fromSnapshot(JSON.parse(JSON.stringify(a.memory)));assert.deepEqual(restored.snapshot(),memory);
 // A later visible zero must replace stale positive evidence.
 w.tick=2;place(a,s);const current=observeAgent(w,a.id,{range:1});
 memory=a.memory.update({...current,waterSources:[{...current.waterSources[0],availableKg:0}]});
 assert.equal(a.memory.query({kind:'water-source'})[0].value.availableKg,0);
 const depleted=decideMotivatedAgent({...input,observation:{...current,waterSources:[{...current.waterSources[0],availableKg:0}]},memory});
 assert.notEqual(depleted.decision.action.kind,'drink');
});
test('stable contention, exhausted evidence and no failed relief',()=>{
 const w=create({drinking:{...drinking,sources:[{...source,massKg:.5}]}}),[a,b]=w.agents,s=w.waterSources[0];
 place(a,s);place(b,s);for(const x of w.agents.slice(2)){x.energy=0;x.resting=true;}
 w.agents=[b,a,...w.agents.slice(2)];
 const before=totals(w),prior=b.biology;stepWorld(w);
 assert.equal(a.lastOutcome.kind,'drink');assert.equal(b.decision.action.kind,'drink');assert.equal(b.lastOutcome.kind,'rejected');
 assert.equal(body(w,b).lastSequence,0);assert.equal(w.consumption.reservoirMassKg(b.id),0);
 assert.deepEqual(b.biology,advanceBiology(prior,60,{kind:'idle',status:'failed'},w.biology.config));
 assert.equal(s.availableKg,0);assert.equal(w.history.query({kind:'biology.drunk'}).length,1);
 assert.deepEqual(totals(w).mass,before.mass);stepWorld(w);
 assert.equal(b.observation.waterSources.find(x=>x.id===s.id).availableKg,0);
 assert.notEqual(b.decision.action.kind,'drink');
});
test('full reservoir, invalid proximity, source permission, rollback and replay do not grant relief',()=>{
 const w=create({drinking:{...drinking,bodyCapacityKg:.5}}),a=w.agents[0],s=w.waterSources[0];
 const inv=w.physicalInventory,initial=capture(w);
 // Use QA's original independent boundary auditor for every direct attempt.
 const attempt=(action,success=false)=>{
  const before=capture(w), events=w.history.query({kind:'biology.drunk'}).length;
  const r=executeAgentAction(w,a,action);
  const after=capture(w);
  assert.equal(r.kind,success?'drink':'rejected');
  const result=auditDrinkingBoundary(before,after,registry(w),{
   kind:'drink',materialId:'water',phase:'liquid',agentId:a.id,sequence:action.sequence,
   sourceOwnerId:'deposit:'+action.targetId,massKg:w.drinking.doseKg,
   expectedInventoryRevision:before.inventory.revision,
  },r.drinking??null);
  assert.equal(result.status,success?'succeeded':'rejected');
  assert.equal(w.history.query({kind:'biology.drunk'}).length-events,success?1:0);
  return r;
 };
 attempt(request(w,a));
 place(a,s);attempt({...request(w,a),targetId:w.hub.id});
 const transact=inv.transact;inv.transact=()=>{throw new RangeError('injected');};
 try{attempt(request(w,a));}finally{inv.transact=transact;}
 assert.deepEqual(capture(w),initial);
 const q=request(w,a),success=attempt(q,true);
 close(success.drinking.thirstRelief,.8);
 const committed=capture(w);
 attempt(q);attempt(request(w,a));
 assert.deepEqual(capture(w),committed);
 const restoredInv=PhysicalInventory.restore(committed.inventory),
  restored=PhysicalConsumption.restore(restoredInv,committed.consumption);
 assert.throws(()=>restored.drink({kind:'drink',materialId:'water',phase:'liquid',agentId:a.id,
   sourceOwnerId:success.drinking.sourceOwnerId,expectedInventoryRevision:restoredInv.revision,sequence:1,massKg:.5}));
 // Keep the other agents live: the source tile has another initially thirsty occupant.
 const other=w.agents.filter(b=>b.id!==a.id&&b.x===s.x&&b.y===s.y);
 assert.equal(other.length,1);
 assert.equal(body(w,other[0]).lastSequence,0);
 stepWorld(w);
 const checked=checkCompletedTick(w,committed);
 assert.equal(a.motivation.evaluations[0].feasibility,'blocked');
 assert.notEqual(a.lastOutcome.kind,'drink');
 assert.equal(body(w,a).lastSequence,1);
 assert.equal(w.consumption.reservoirMassKg(a.id),.5);
 assert.deepEqual(checked.receipts.map(r=>r.agentId),other.map(b=>b.id));
 const events=w.history.query({kind:'biology.drunk'});
 assert.deepEqual(events.map(e=>[e.tick,e.actorId,e.details.sequence,e.details.massKg]),
  [[0,a.id,1,.5],[1,other[0].id,1,.5]]);
 assert.equal(s.availableKg,19);
 assert.equal(w.consumption.reservoirMassKg(other[0].id),.5);
 console.log('GAIA_DRINK_REPLAY_ATTRIBUTION '+JSON.stringify({events:events.map(e=>({tick:e.tick,agentId:e.actorId,sequence:e.details.sequence,massKg:e.details.massKg,relief:e.details.thirstRelief,sourceOwnerId:e.details.sourceOwnerId,reservoirOwnerId:e.details.reservoirOwnerId})),
  originalThirstBeforeTick:committed.consumption.bodies.find(b=>b.agentId===a.id).physiology.thirst,
  originalThirstAfterTick:a.biology.thirst,otherThirstAfterTick:other[0].biology.thirst,sourceKg:s.availableKg}));
});
test('QA motivated audit explicitly excludes drinking-enabled scenarios',()=>{
 const config={seed:42,ticks:10,agentCount:2,resourceMode:'physical'};
 assert.deepEqual(runMotivatedAudit(config),runMotivatedAudit({...config,drinking:false}));
 assert.throws(()=>runMotivatedAudit({...config,drinking}),/drinking-disabled/);
});
