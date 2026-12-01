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
 const trace=[];let saw=false,drank=false,reconsidered=false,maxError=0;
 assert.equal(observeAgent(a,first.id,{range:2}).waterSources.length,0);
 for(let tick=1;tick<=40;tick++){
  const pre=first.biology, p={x:first.x,y:first.y};stepWorld(a);stepWorld(b);
  const o=first.lastOutcome, m=first.motivation;
  if(first.observation.waterSources.length)saw=true;
  if(o.kind==='drink'&&!drank){
   assert.ok(saw);assert.ok(o.drinking.thirstRelief>0);assert.equal(o.drinking.sequence,1);
   assert.deepEqual(first.biology,advanceBiology(o.drinking.physiology,60,{kind:'idle',status:'succeeded'},a.biology.config));
   assert.ok(first.biology.thirst<pre.thirst);drank=true;
  }else if(drank&&m.selectedGoal!=='obtain-water')reconsidered=true;
  if(!reconsidered||trace.length<4)trace.push({tick,from:p,to:{x:first.x,y:first.y},visible:first.observation.waterSources.map(s=>s.id),
   selected:m.selectedGoal,intention:first.decision.intention,outcome:o.kind,thirstBefore:pre.thirst,thirstAfter:first.biology.thirst,
   sourceKg:a.waterSources[0].availableKg,bodyKg:a.consumption.reservoirMassKg(first.id),sequence:body(a,first).lastSequence});
  const t=totals(a);assert.deepEqual(t.mass,initial.mass);maxError=Math.max(maxError,Math.abs(t.energy-initial.energy));
  assert.ok(maxError/initial.energy<1e-12);
  assert.equal(a.waterSources[0].availableKg+a.agents.reduce((n,x)=>n+a.consumption.reservoirMassKg(x.id),0),20);
 }
 assert.ok(saw&&drank&&reconsidered,JSON.stringify(trace));assert.equal(snapshot(a),snapshot(b));
 console.log('GAIA_AUTONOMOUS_DRINK '+JSON.stringify({trace,initialMass:initial.mass,finalMass:totals(a).mass,maxErrorJ:maxError,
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
 const before=w.consumption.snapshot(),inv=w.physicalInventory,initial=inv.snapshot();
 assert.equal(executeAgentAction(w,a,request(w,a)).kind,'rejected');
 place(a,s);assert.equal(executeAgentAction(w,a,{...request(w,a),targetId:w.hub.id}).kind,'rejected');
 const transact=inv.transact;inv.transact=()=>{throw new RangeError('injected');};
 try{assert.equal(executeAgentAction(w,a,request(w,a)).kind,'rejected');}finally{inv.transact=transact;}
 assert.deepEqual(w.consumption.snapshot(),before);assert.deepEqual(inv.snapshot(),initial);
 const q=request(w,a);const success=executeAgentAction(w,a,q);assert.equal(success.kind,'drink');
 close(success.drinking.thirstRelief,.8);const committed=w.consumption.snapshot(),inventory=inv.snapshot();
 assert.equal(executeAgentAction(w,a,q).kind,'rejected');assert.equal(executeAgentAction(w,a,request(w,a)).kind,'rejected');
 assert.deepEqual(w.consumption.snapshot(),committed);assert.deepEqual(inv.snapshot(),inventory);
 const restoredInv=PhysicalInventory.restore(inventory), restored=PhysicalConsumption.restore(restoredInv,committed);
 assert.throws(()=>restored.drink({kind:'drink',materialId:'water',phase:'liquid',agentId:a.id,
   sourceOwnerId:success.drinking.sourceOwnerId,expectedInventoryRevision:restoredInv.revision,sequence:1,massKg:.5}));
 stepWorld(w);assert.equal(a.motivation.evaluations[0].feasibility,'blocked');
 assert.equal(w.history.query({kind:'biology.drunk'}).length,1);
});
