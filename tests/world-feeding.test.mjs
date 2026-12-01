import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {advanceBiology} from '../.sim-test/biology/index.js';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {AgentMemory} from '../.sim-test/memory/index.js';
import {observeAgent} from '../.sim-test/perception/index.js';
import {decideMotivatedAgent} from '../.sim-test/agents/motivations/index.js';
import {resolveAdaptiveFeedback,restoreAdaptiveState} from '../.sim-test/agents/motivations/adaptive.js';
import {createHash} from 'node:crypto';

const source={x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:8,temperatureC:25};
const food={sources:[source],biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4};
const water={sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6};
const initial={hunger:.95,thirst:0,fatigue:0,condition:1};
const base={agentMode:'motivated',resourceMode:'physical',biology:{initial},feeding:food,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,eventCapacity:4096};
const make=(o={})=>createWorld(42,{...base,...o});
const place=(a,s)=>Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
const pair=w=>({inventory:w.physicalInventory.snapshot(),consumption:w.consumption.snapshot()});
const request=(w,a,overrides={})=>({kind:'feed',targetId:w.foodSources[0].id,foodProfileId:F.id,sequence:w.consumption.getNutrition(a.id).lastFeedingSequence+1,...overrides});
const choice=a=>a.adaptiveArbitration??a.motivation;
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const kg=(samples,owner,material)=>sum(samples.filter(s=>s.ownerId===owner&&s.materialId===material),s=>s.massKg);
function totals(samples){
 const mass={};let energy=0,correction=0;
 for(const s of samples){
  mass[s.materialId]=(mass[s.materialId]??0)+s.massKg;
  const y=sensibleEnergyJ(s)-correction,next=energy+y;
  correction=(next-energy)-y;energy=next;
 }
 return {mass,energy,grossReferenceJ:(mass.sucrose??0)*16490000};
}
function conserve(w,initial){
 const after=totals(w.physicalInventory.snapshot().samples);
 assert.deepEqual(after.mass,initial.mass);assert.equal(after.grossReferenceJ,initial.grossReferenceJ);
 const error=Math.abs(after.energy-initial.energy);assert.ok(error<=1e-12*Math.max(1,initial.energy));return error;
}
// Independently reconstruct actual adjacent food movements and check every
// physical field, owner, revision, sequence and physiological successor.
function verifyFeed(before,after,q,r){
 if(!r){assert.deepEqual(after,before);return;}
 const old=before.consumption.bodies.find(b=>b.agentId===q.agentId);
 const n=before.consumption.nutrition.individuals.find(b=>b.agentId===q.agentId);
 assert.equal(r.agentId,q.agentId);assert.equal(r.sequence,n.lastFeedingSequence+1);
 assert.equal(r.sequence,q.sequence);assert.equal(r.inventoryRevision,before.inventory.revision+1);
 assert.equal(q.expectedInventoryRevision,before.inventory.revision);
 assert.equal(after.inventory.revision,r.inventoryRevision);
 assert.equal(r.sourceOwnerId,q.sourceOwnerId);assert.equal(r.digestiveOwnerId,n.digestiveOwnerId);
 assert.equal(r.foodProfileId,F.id);assert.equal(r.biologicalProfileId,F.biologicalProfileId);
 assert.equal(r.materialId,'sucrose');assert.equal(r.phase,'solid');assert.equal(r.massKg,q.massKg);
 assert.equal(r.carbohydrateKg,q.massKg);assert.equal(r.referenceFoodEnergyJ,q.massKg*16000000);
 assert.equal(r.ingestedGrossCombustionEnergyJ,q.massKg*16490000);assert.equal(r.metabolicEnergyCreditedJ,0);
 const expected=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
 let left=q.massKg,nextId=before.inventory.nextSampleId,index=0;
 for(const s of before.inventory.samples.filter(s=>s.ownerId===q.sourceOwnerId&&s.materialId==='sucrose'&&s.phase==='solid').sort((a,b)=>a.sampleId-b.sampleId)){
  if(!left)break;
  const take=Math.min(left,s.massKg),m=r.movements[index++];
  assert.equal(m.sourceSampleId,s.sampleId);assert.equal(m.massKg,take);
  if(take===s.massKg)assert.equal(m.transferredSampleId,s.sampleId);
  else{assert.equal(m.transferredSampleId,nextId++);expected.set(s.sampleId,{...s,massKg:s.massKg-take});}
  expected.set(m.transferredSampleId,{...s,sampleId:m.transferredSampleId,massKg:take,ownerId:n.digestiveOwnerId});left-=take;
 }
 assert.equal(left,0);assert.equal(index,r.movements.length);assert.equal(after.inventory.nextSampleId,nextId);
 assert.deepEqual(after.inventory.samples,[...expected.values()].sort((a,b)=>a.sampleId-b.sampleId));
 assert.equal(r.digestiveMassKgAfter,kg(after.inventory.samples,n.digestiveOwnerId,'sucrose'));
 const mapped=Math.min(1,q.massKg*n.hungerReliefPerKg),physiology={...old.physiology,hunger:Math.max(0,old.physiology.hunger-mapped)};
 assert.equal(r.mappedRelief,mapped);assert.equal(r.hungerRelief,old.physiology.hunger-physiology.hunger);
 assert.deepEqual(r.physiology,physiology);
 assert.deepEqual(after.consumption,{...before.consumption,inventoryRevision:r.inventoryRevision,
  bodies:before.consumption.bodies.map(b=>b.agentId===q.agentId?{...b,physiology}:b),
  nutrition:{...before.consumption.nutrition,individuals:before.consumption.nutrition.individuals.map(b=>b.agentId===q.agentId?{...b,lastFeedingSequence:q.sequence}:b)}});
 const t=totals(before.inventory.samples),u=totals(after.inventory.samples);
 assert.deepEqual(t.mass,u.mass);assert.equal(t.grossReferenceJ,u.grossReferenceJ);assert.ok(Math.abs(t.energy-u.energy)<=1e-12*t.energy);
}
function attach(w){
 const c=w.consumption,feed=c.feed,advance=c.advanceIndividual,drink=c.drink,loss=c.advanceWaterTurnover;
 const calls={feeds:0,rejectedFeeds:0,biology:0,drinks:0,losses:0};
 const biology=new Set(),feedReceipts=new Map();
 c.feed=function(q){
  assert.equal(w.enhancedTick.phase,'action');assert.equal(w.enhancedTick.agentId,q.agentId);
  const before=pair(w);let r,error;
  try{r=feed.call(c,q);}catch(e){error=e;}
  verifyFeed(before,pair(w),q,r);
  if(error){calls.rejectedFeeds++;throw error;}
  calls.feeds++;feedReceipts.set(q.agentId,r);return r;
 };
 c.drink=function(q){assert.equal(w.enhancedTick.phase,'action');const r=drink.call(c,q);calls.drinks++;return r;};
 c.advanceWaterTurnover=function(q){
  assert.equal(w.enhancedTick.phase,'turnover');const before=pair(w),r=loss.call(c,q),after=pair(w);
  const old=before.consumption.bodies.find(b=>b.agentId===q.agentId),next=after.consumption.bodies.find(b=>b.agentId===q.agentId);
  assert.deepEqual(next,old);assert.deepEqual(after.consumption.nutrition,before.consumption.nutrition);
  assert.equal(kg(before.inventory.samples,r.bodyOwnerId,'water')-kg(after.inventory.samples,r.bodyOwnerId,'water'),r.massKg);
  assert.equal(kg(after.inventory.samples,r.wasteOwnerId,'water')-kg(before.inventory.samples,r.wasteOwnerId,'water'),r.massKg);
  assert.deepEqual(before.inventory.samples.filter(s=>s.materialId==='sucrose'),after.inventory.samples.filter(s=>s.materialId==='sucrose'));
  calls.losses++;return r;
 };
 c.advanceIndividual=function(id,seconds,activity,config){
  assert.equal(w.enhancedTick.phase,'biology');assert.equal(w.enhancedTick.agentId,id);
  const k=w.tick+':'+id;assert.ok(!biology.has(k));biology.add(k);
  assert.equal(seconds,w.tickDurationSeconds);
  const before=pair(w),r=advance.call(c,id,seconds,activity,config),after=pair(w);
  assert.deepEqual(after.inventory,before.inventory);assert.deepEqual(after.consumption.nutrition,before.consumption.nutrition);
  const expected=before.consumption.bodies.map(b=>b.agentId===id?{...b,physiology:advanceBiology(b.physiology,seconds,activity,config)}:b);
  assert.deepEqual(after.consumption,{...before.consumption,bodies:expected});
  calls.biology++;return r;
 };
 return {calls,detach(){delete c.feed;delete c.advanceIndividual;delete c.drink;delete c.advanceWaterTurnover;}};
}
function audit(w,ticks){
 const initial=totals(w.physicalInventory.snapshot().samples),trace=[],eat=new Set(),drinkers=new Set(),seen=new Set();
 let maxErrorJ=0,feeds=0,drinks=0,hungerRelief=0,thirstRelief=0,foodSearch=0,foodApproach=0,surveyFood=0,mandatoryRest=0,voluntaryRest=0,work=0,delivered=0,full=0,rejectedFeeds=0,firstFeed=null,reconsidered=null;
 const a0=w.agents[0],obs=attach(w);
 try{
 for(let i=1;i<=ticks;i++){
  const prior=new Map(w.agents.map(a=>[a.id,{bio:a.biology,seq:w.consumption.getNutrition(a.id).lastFeedingSequence,waterSeq:w.consumption.getBody(a.id).lastSequence,foodKg:w.consumption.digestiveMassKg(a.id),energy:a.energy,cargo:a.cargo.wood+a.cargo.stone,x:a.x,y:a.y}]));
  stepWorld(w);
  for(const a of w.agents){
   const p=prior.get(a.id),o=a.lastOutcome,sel=choice(a),f=o.feeding,d=o.drinking,e=(sel.base??sel).evaluations.find(e=>e.goal===sel.selectedGoal);
   const n=w.consumption.getNutrition(a.id),b=w.consumption.getBody(a.id);
   assert.equal(a.biology,b.physiology);assert.equal(n.lastFeedingSequence,p.seq+Number(!!f));assert.equal(b.lastSequence,p.waterSeq+Number(!!d));
   assert.equal(w.consumption.digestiveMassKg(a.id),p.foodKg+(f?.massKg??0));
   assert.ok(a.memory.size<=w.memoryCapacity);
   assert.equal(o.requested,a.decision.action.kind);
   if(a.observation.foodSources.some(s=>s.availableKg>=w.feeding.doseKg))seen.add(a.id);
   if(o.kind==='move'&&sel.selectedGoal==='obtain-food'){
    if(e.feasibility==='search-only')foodSearch++;else foodApproach++;
   }
   if(a.surveySelection?.goal==='obtain-food'){surveyFood++;assert.equal(e.feasibility,'search-only');assert.equal(o.kind,'move');}
   if(f){feeds++;eat.add(a.id);hungerRelief+=f.hungerRelief;assert.equal(a.energy,p.energy);assert.equal(f.metabolicEnergyCreditedJ,0);
    assert.equal(w.history.query({kind:'biology.fed',fromTick:i,toTick:i}).filter(e=>e.actorId===a.id&&e.details.sequence===f.sequence).length,1);
    assert.deepEqual(a.biology,advanceBiology(f.physiology,w.tickDurationSeconds,{kind:'idle',status:'succeeded'},w.biology.config));}
   if(d){drinks++;drinkers.add(a.id);thirstRelief+=d.thirstRelief;}
   if(o.requested==='feed'&&o.kind==='rejected'){rejectedFeeds++;assert.equal(f,undefined);assert.equal(a.biology.hunger,advanceBiology(p.bio,w.tickDurationSeconds,{kind:'idle',status:'failed'},w.biology.config).hunger);}
   if(o.kind==='rest'){if(o.reason==='mandatory-rest')mandatoryRest++;else voluntaryRest++;}
   if(o.kind==='harvest'||o.kind==='deliver'){work++;if(o.kind==='deliver')delivered+=p.cargo;}
   full+=Number(a.cargo.wood+a.cargo.stone===3);
   if(w.adaptive){
    assert.equal(a.adaptiveState.pending,null);assert.equal(a.adaptiveFeedback.actual,o.kind);
    assert.equal(a.adaptiveFeedback.feed?.relief,f?.hungerRelief);assert.equal(a.adaptiveFeedback.drink?.relief,d?.thirstRelief);
    assert.deepEqual(restoreAdaptiveState(JSON.parse(JSON.stringify(a.adaptiveState))),a.adaptiveState);
   }
   if(a===a0){
    if(f)firstFeed??=i;else if(firstFeed!==null&&sel.selectedGoal!=='obtain-food')reconsidered??=i;
    if(i<=8||f||d)trace.push({tick:i,from:[p.x,p.y],to:[a.x,a.y],visible:a.observation.foodSources.map(s=>[s.id,s.availableKg]),desired:sel.desiredGoal,selected:sel.selectedGoal,intention:a.decision.intention,outcome:o.kind,hungerBefore:p.bio.hunger,hungerAfterRelief:f?.physiology.hunger??null,hungerAfter:a.biology.hunger,relief:f?.hungerRelief??0,foodKg:f?.massKg??0,referenceJ:f?.referenceFoodEnergyJ??0,sequence:n.lastFeedingSequence,thirst:a.biology.thirst,sourceKg:w.foodSources[0].availableKg,digestiveKg:w.consumption.digestiveMassKg(a.id)});
   }
  }
  maxErrorJ=Math.max(maxErrorJ,conserve(w,initial));
  assert.equal(sum(w.foodSources,s=>s.availableKg)+sum(w.agents,a=>w.consumption.digestiveMassKg(a.id)),initial.mass.sucrose);
  if(w.drinking)assert.equal(sum(w.waterSources,s=>s.availableKg)+sum(w.agents,a=>w.consumption.reservoirMassKg(a.id))+(w.waterTurnover?sum(w.agents,a=>w.consumption.wasteMassKg(w.consumption.getWaterTurnover(a.id).wasteOwnerId)):0),initial.mass.water);
 }
 }finally{obs.detach();}
 assert.equal(obs.calls.biology,ticks*w.agents.length);assert.equal(obs.calls.feeds,feeds);
 assert.equal(obs.calls.drinks,drinks);assert.equal(obs.calls.losses,w.waterTurnover?ticks*w.agents.length:0);
 return {feeds,drinks,feeders:eat.size,drinkers:drinkers.size,discoverers:seen.size,hungerRelief,thirstRelief,foodSearch,foodApproach,surveyFood,mandatoryRest,voluntaryRest,work,delivered,full,rejectedFeeds,firstFeed,reconsidered,sourceKg:sum(w.foodSources,s=>s.availableKg),digestiveKg:sum(w.agents,a=>w.consumption.digestiveMassKg(a.id)),waterSourceKg:sum(w.waterSources??[],s=>s.availableKg),bodyWaterKg:sum(w.agents,a=>w.consumption.reservoirMassKg(a.id)),wasteKg:w.waterTurnover?sum(w.agents,a=>w.consumption.wasteMassKg(w.consumption.getWaterTurnover(a.id).wasteOwnerId)):0,meanCondition:sum(w.agents,a=>a.biology.condition)/w.agents.length,initialMass:initial.mass,finalMass:totals(w.physicalInventory.snapshot().samples).mass,maxErrorJ,calls:obs.calls,trace,sha256:createHash('sha256').update(snapshot(w)).digest('hex')};
}
test('feeding opt-in, explicit eligible profiles and unchanged disabled snapshots',()=>{
 for(const drinking of [false,water])for(const adaptive of [false,true]){
  const a=make({feeding:false,drinking,adaptive}),b=createWorld(42,{agentMode:'motivated',resourceMode:'physical',biology:{initial},perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,eventCapacity:4096,drinking,adaptive});
  for(let i=0;i<4;i++){stepWorld(a);stepWorld(b);assert.equal(snapshot(a),snapshot(b));}
  assert.equal(a.foodSources,undefined);assert.equal(a.agents[0].observation.foodSources,undefined);
 }
 for(const feeding of [{...food,biologicalProfileId:'wrong'},{...food,sources:[{...source,foodProfileId:'wrong'}]},{...food,sources:[{...source,materialId:'wood'}]},{...food,sources:[{...source,x:-1}]},{...food,doseKg:.1}]){
  assert.throws(()=>make({feeding}));
 }
 assert.throws(()=>make({agentMode:'knowledge'}));assert.throws(()=>make({resourceMode:'legacy'}));assert.throws(()=>make({biology:false}));
 const w=make(),a=w.agents[0];assert.throws(()=>{a.biology={};});
 assert.equal(w.consumption.snapshot().nutrition.individuals.length,14);assert.equal(w.consumption.getBody(a.id).config.capacityKg,0);
});
test('autonomous discovery, approach, committed ingestion and reconsideration',()=>{
 for(const adaptive of [false,true])for(const discovery of [false,true]){
  const a=make({adaptive,discovery,thermal:true}),b=make({adaptive,discovery,thermal:true});
  const r=audit(a,40);for(let i=0;i<40;i++)stepWorld(b);assert.equal(snapshot(a),snapshot(b));
  assert.ok(r.firstFeed!==null&&r.reconsidered>r.firstFeed&&r.foodApproach>0&&r.foodSearch>0,JSON.stringify(r));
  assert.ok(r.trace.some(t=>t.visible.length===0&&t.selected==='obtain-food'&&t.outcome==='move'));
  assert.ok(r.trace.some(t=>t.outcome==='feed'&&t.relief>0));
  if(discovery)assert.ok(r.surveyFood>0);
  console.log('GAIA_WORLD_FEED_DEMO '+JSON.stringify({adaptive,discovery,...r}));
 }
});
test('mixed hunger, thirst, rest and work with matched policies and water turnover',()=>{
 for(const adaptive of [false,true])for(const discovery of [false,true]){
  const w=make({adaptive,discovery,drinking:water,waterTurnover:{lossMilligramsPerHour:500000},
   biology:{initial:{...initial,thirst:.95}}});
  w.agents.at(-1).energy=12;
  const r=audit(w,100);
  assert.ok(r.feeds>0&&r.drinks>0&&r.mandatoryRest>0&&r.work>0,JSON.stringify(r));
  console.log('GAIA_WORLD_FEED_MIXED '+JSON.stringify({adaptive,discovery,...r,trace:r.trace.slice(0,8)}));
 }
});
test('food perception and memory are local, bounded, restorable, current evidence overrides stale stock',()=>{
 const a=make({feeding:{...food,sources:[{...source,x:30,y:17}]},discovery:true}),
 b=make({feeding:{...food,sources:[{...source,x:22,y:18,massKg:4}]},discovery:true});
 for(const w of [a,b])place(w.agents[0],{x:26,y:15});
 stepWorld(a);stepWorld(b);
 assert.deepEqual(a.agents[0].observation.foodSources,[]);assert.deepEqual(b.agents[0].observation.foodSources,[]);
 assert.deepEqual(a.agents[0].decision,b.agents[0].decision);assert.deepEqual(a.agents[0].discoveryState,b.agents[0].discoveryState);
 const w=make({memoryCapacity:512}),x=w.agents[0],s=w.foodSources[0];place(x,s);
 let observation=observeAgent(w,x.id,{range:6}),memory=x.memory.update(observation);
 place(x,{x:s.x-2,y:s.y});w.tick=1;observation=observeAgent(w,x.id,{range:1});memory=x.memory.update(observation);
 assert.equal(observation.foodSources.length,0);assert.equal(x.memory.query({kind:'food-source'})[0].status,'stale');
 const input={observation,memory,own:{energy:x.energy,resting:false,cargo:x.cargo},biology:x.biology,policy:{width:w.width,height:w.height,cargoLimit:3},feeding:{doseKg:.125,freeCapacityKg:.5,sequence:1,biologicalProfileId:F.biologicalProfileId}};
 let r=decideMotivatedAgent(input);assert.equal(r.evaluations[1].opportunity,'remembered');assert.equal(r.decision.action.kind,'move');
 assert.deepEqual(AgentMemory.fromSnapshot(JSON.parse(JSON.stringify(x.memory))).snapshot(),memory);
 w.tick=2;place(x,s);observation=observeAgent(w,x.id,{range:1});
 observation={...observation,foodSources:[{...observation.foodSources[0],availableKg:0}]};memory=x.memory.update(observation);
 assert.equal(x.memory.query({kind:'food-source'})[0].value.availableKg,0);
 r=decideMotivatedAgent({...input,observation,memory});assert.notEqual(r.decision.action.kind,'feed');
});
test('stable-ID competition and exhaustion, rejected feeds grant no relief',()=>{
 const w=make({feeding:{...food,sources:[{...source,massKg:.125}]},adaptive:true}),[a,b,...others]=w.agents,s=w.foodSources[0];
 place(a,s);place(b,s);for(const x of others){x.energy=0;x.resting=true;}
 w.agents=[b,a,...others];const before=b.biology,initial=totals(w.physicalInventory.snapshot().samples);
 stepWorld(w);
 assert.equal(a.lastOutcome.kind,'feed');assert.equal(b.lastOutcome.requested,'feed');assert.equal(b.lastOutcome.kind,'rejected');
 assert.deepEqual(b.biology,advanceBiology(before,60,{kind:'idle',status:'failed'},w.biology.config));
 assert.equal(w.consumption.getNutrition(b.id).lastFeedingSequence,0);assert.equal(s.availableKg,0);
 assert.equal(w.history.query({kind:'biology.fed'}).length,1);assert.equal(b.adaptiveFeedback.feed,undefined);
 assert.equal(b.adaptiveState.evidence.find(e=>e.goal==='obtain-food').rejected,1);
 stepWorld(w);assert.equal(b.observation.foodSources[0].availableKg,0);assert.notEqual(b.decision.action.kind,'feed');conserve(w,initial);
});
test('direct authorization, staged transaction rollback, replay and permanent digestive saturation',()=>{
 const w=make({feeding:{...food,digestiveCapacityKg:.125}}),a=w.agents[0],s=w.foodSources[0],inv=w.physicalInventory;
 const attempt=(q,ok=false)=>{
  const before=pair(w),events=w.history.query({kind:'biology.fed'}).length;
  const r=executeAgentAction(w,a,q);assert.equal(r.kind,ok?'feed':'rejected');
  verifyFeed(before,pair(w),{...q,agentId:a.id,sourceOwnerId:'deposit:'+q.targetId,massKg:w.feeding.doseKg,expectedInventoryRevision:before.inventory.revision},r.feeding);
  assert.equal(w.history.query({kind:'biology.fed'}).length-events,ok?1:0);return r;
 };
 attempt(request(w,a));place(a,s);attempt(request(w,a,{targetId:w.hub.id}));attempt(request(w,a,{foodProfileId:'invalid'}));
 const original=inv.transact;
 inv.transact=function(revision,ops){return original.call(this,revision,[...ops,{kind:'split',sampleId:Number.MAX_SAFE_INTEGER,massKg:.125}]);};
 try{attempt(request(w,a));}finally{delete inv.transact;}
 const q=request(w,a),r=attempt(q,true);assert.equal(r.feeding.sequence,1);
 attempt(q);attempt(request(w,a));
 const saved=pair(w),restoredInv=PhysicalInventory.restore(saved.inventory),restored=PhysicalConsumption.restore(restoredInv,saved.consumption);
 assert.throws(()=>restored.feed({kind:'feed',agentId:a.id,sourceOwnerId:'deposit:'+s.id,foodProfileId:F.id,massKg:.125,sequence:1,expectedInventoryRevision:restoredInv.revision}));
 assert.equal(w.tick,0);stepWorld(w);assert.equal(choice(a).evaluations[1].feasibility,'blocked');
 assert.equal(w.consumption.digestiveMassKg(a.id),.125);assert.notEqual(a.lastOutcome.kind,'feed');
});
test('zero-relief physical commit does not count as adaptive nourishment',()=>{
 const w=make({adaptive:true,feeding:{...food,hungerReliefPerKg:0}}),a=w.agents[0];place(a,w.foodSources[0]);
 stepWorld(w);const r=a.lastOutcome.feeding;assert.ok(r);assert.equal(r.hungerRelief,0);
 assert.equal(r.massKg,.125);assert.equal(a.adaptiveFeedback.feed.relief,0);
 const e=a.adaptiveState.evidence.find(e=>e.goal==='obtain-food');assert.equal(e.successes,0);assert.equal(e.unsuccessful,1);
 assert.throws(()=>resolveAdaptiveFeedback(a.adaptiveState,a.adaptiveFeedback));assert.equal(w.consumption.getNutrition(a.id).lastFeedingSequence,1);
});
test('zero perception permits only real same-tile food, feeding failure latches after commit',()=>{
 const w=make({perceptionRange:0,discovery:true,adaptive:true,feeding:{...food,sources:[{...source,x:24,y:16}]}});
 stepWorld(w);assert.equal(w.agents[0].lastOutcome.kind,'feed');
 assert.ok(w.agents.every(a=>a.lastOutcome.kind!=='move'&&!a.surveySelection&&a.observation.foodSources.every(s=>s.x===a.observation.observer.x&&s.y===a.observation.observer.y)));
 const fail=make({drinking:water,waterTurnover:{lossMilligramsPerHour:500000},adaptive:true}),a=fail.agents[0];place(a,fail.foodSources[0]);
 const c=fail.consumption;let committed;
 c.advanceWaterTurnover=function(){committed=pair(fail);throw new Error('injected post-feed turnover failure');};
 try{assert.throws(()=>stepWorld(fail),/injected/);}finally{delete c.advanceWaterTurnover;}
 assert.ok(committed);assert.deepEqual(pair(fail),committed);assert.equal(fail.enhancedTick.phase,'failed');
 assert.equal(fail.enhancedTick.completedTick,0);assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);
 assert.equal(c.getBody(a.id).lastSequence,0);assert.equal(c.getWaterTurnover(a.id).throughMs,0);
 assert.equal(a.adaptiveState.pending.kind,'feed');assert.equal(a.lastOutcome,undefined);
 assert.equal(fail.history.query({kind:'biology.fed'}).length,1);
 const saved=snapshot(fail);assert.throws(()=>stepWorld(fail));assert.throws(()=>executeAgentAction(fail,a,request(fail,a)));assert.equal(snapshot(fail),saved);
 console.log('GAIA_WORLD_FEED_FAIL_STOP '+JSON.stringify({sequence:c.getNutrition(a.id).lastFeedingSequence,bodyWaterSequence:c.getBody(a.id).lastSequence,digestiveKg:c.digestiveMassKg(a.id),cursor:c.getWaterTurnover(a.id).throughMs,phase:fail.enhancedTick.phase}));
});
