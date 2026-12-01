import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {advanceBiology} from '../.sim-test/biology/index.js';
import {restoreAdaptiveState,resolveAdaptiveFeedback} from '../.sim-test/agents/motivations/adaptive.js';
import {runMotivatedAudit} from '../.sim-test/diagnostics/motivated-audit.js';
import {runDrinkingAudit} from '../.sim-test/diagnostics/drinking-audit.js';
import {getMaterial} from '../.sim-test/materials/index.js';
const base={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
 perceptionRange:2,tickDurationSeconds:60,drinking:{sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6}};
const turnover={lossMilligramsPerHour:500000};
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const make=(opts={})=>createWorld(42,{...base,...opts});
const choice=a=>a.adaptiveArbitration??a.motivation;
const mass=(samples,owner)=>sum(samples.filter(s=>s.ownerId===owner&&s.materialId==='water'),s=>s.massKg);
const energy=s=>sum(s,x=>x.massKg*getMaterial(x.materialId).specificHeatJPerKgK*(x.temperatureC+273.15));
function audit(w,ticks){
 const inv=w.physicalInventory, c=w.consumption, initial=inv.snapshot(), initialJ=energy(initial.samples);
 const totals=s=>Object.fromEntries(['wood','stone','water'].map(m=>[m,sum(s.filter(x=>x.materialId===m),x=>x.massKg)]));
 const initialMass=totals(initial.samples), trace=[], seen=new Set(),drinkers=new Set(),fullRuns=new Map();
 let commits=0,rejected=0,relief=0,loss=0,lossEvents=0,search=0,approach=0,delivered=0,lastDelivery=null,maxFull=0,maxError=0,exhausted=null,firstDrink=null;
 for(let i=1;i<=ticks;i++){
  const before=inv.snapshot(), prior=w.agents.map(a=>({id:a.id,bio:a.biology,body:c.getBody(a.id),kg:c.reservoirMassKg(a.id),cargo:a.cargo.wood+a.cargo.stone}));
  const water=new Map(before.samples.filter(s=>s.materialId==='water').map(s=>[s.sampleId,s]));
  let lastNew=before.nextSampleId-1;
  stepWorld(w);
  const after=inv.snapshot(), events=w.history.query({fromTick:i,toTick:i});
  const moves=(r,from,to)=>{
   let remaining=r.massKg;
   for(const m of r.movements){
    const s=[...water.values()].filter(s=>s.ownerId===from).sort((a,b)=>a.sampleId-b.sampleId)[0];
    assert.equal(m.sourceSampleId,s.sampleId);assert.equal(m.massKg,Math.min(s.massKg,remaining));
    if(m.massKg===s.massKg)assert.equal(m.transferredSampleId,s.sampleId);
    else{assert.ok(m.transferredSampleId>lastNew&&m.transferredSampleId<after.nextSampleId);lastNew=m.transferredSampleId;
      water.set(s.sampleId,{...s,massKg:s.massKg-m.massKg});}
    water.set(m.transferredSampleId,{...s,ownerId:to,massKg:m.massKg,sampleId:m.transferredSampleId});remaining-=m.massKg;
   }
   assert.equal(remaining,0);
  };
  for(const a of [...w.agents].sort((a,b)=>a.id-b.id)){
   const p=prior.find(p=>p.id===a.id),o=a.lastOutcome,r=o.drinking,l=o.waterTurnover,sel=choice(a);
   let expected=p.bio;
   if(a.observation.waterSources.some(s=>s.availableKg>=w.drinking.doseKg))seen.add(a.id);
   if(o.kind==='drink'){
    assert.equal(r.sequence,p.body.lastSequence+1);assert.equal(r.agentId,a.id);
    const mapped=Math.min(1,r.massKg*p.body.config.thirstReliefPerKg);
    expected={...expected,thirst:Math.max(0,expected.thirst-mapped)};
    assert.equal(r.thirstRelief,p.bio.thirst-expected.thirst);assert.deepEqual(r.physiology,expected);
    moves(r,r.sourceOwnerId,r.reservoirOwnerId);commits++;drinkers.add(a.id);relief+=r.thirstRelief;firstDrink??=i;
    assert.equal(events.filter(e=>e.kind==='biology.drunk'&&e.actorId===a.id&&e.details.sequence===r.sequence).length,1);
   }else if(o.requested==='drink'&&o.kind==='rejected')rejected++;
   assert.equal(c.getBody(a.id).lastSequence,p.body.lastSequence+(r?1:0));
   if(w.waterTurnover){
    assert.equal(l.startMs,(i-1)*w.waterTurnover.tickDurationMs);assert.equal(l.endMs,i*w.waterTurnover.tickDurationMs);
    assert.equal(l.agentId,a.id);assert.equal(c.getWaterTurnover(a.id).throughMs,l.endMs);
    moves(l,l.bodyOwnerId,l.wasteOwnerId);loss+=l.massKg;
    assert.equal(events.filter(e=>e.kind==='biology.water_lost'&&e.actorId===a.id).length,l.massKg>0?1:0);
    if(l.massKg>0)lossEvents++;
   }else assert.equal(l,undefined);
   assert.equal(c.reservoirMassKg(a.id),p.kg+(r?.massKg??0)-(l?.massKg??0));
   const activity=['move','harvest','deliver'].includes(o.kind)?{kind:'exertion',status:'succeeded',intensity:w.biology.exertion[o.kind]}:
    o.kind==='rest'?{kind:'rest',status:'succeeded'}:{kind:'idle',status:o.status};
   assert.deepEqual(a.biology,advanceBiology(expected,w.tickDurationSeconds,activity,w.biology.config));
   if(w.adaptive){
    assert.equal(a.adaptiveState.pending,null);assert.equal(a.adaptiveState.lastTick,i);assert.equal(a.goalState,a.adaptiveState.commitment);
    assert.equal(a.goalState.goal,sel.selectedGoal);assert.equal(a.adaptiveFeedback.actual,o.kind);
    assert.equal(a.adaptiveFeedback.requested,o.requested);assert.equal(a.adaptiveFeedback.drink?.relief,r?.thirstRelief);
   }
   if(o.kind==='move'&&sel.selectedGoal==='obtain-water'){
    const e=(sel.base??sel).evaluations.find(e=>e.goal==='obtain-water');
    if(e.feasibility==='search-only')search++;else approach++;
   }
   if(o.kind==='deliver'){delivered+=p.cargo;lastDelivery=i;}
   const run=a.cargo.wood+a.cargo.stone===3?(fullRuns.get(a.id)??0)+1:0;fullRuns.set(a.id,run);maxFull=Math.max(maxFull,run);
   if(a===w.agents[0]&&(i<=5||r||l?.massKg>0&&i<=12))trace.push({tick:i,position:[a.x,a.y],desired:sel.desiredGoal,selected:sel.selectedGoal,
    outcome:o.kind,sequence:c.getBody(a.id).lastSequence,drink:r?.massKg??0,relief:r?.thirstRelief??0,loss:l?.massKg??0,
    body:c.reservoirMassKg(a.id),thirst:a.biology.thirst,source:sum(w.waterSources,s=>s.availableKg)});
  }
  assert.deepEqual(after.samples.filter(s=>s.materialId==='water'),[...water.values()].sort((a,b)=>a.sampleId-b.sampleId));
  assert.deepEqual(totals(after.samples),initialMass);
  maxError=Math.max(maxError,Math.abs(energy(after.samples)-initialJ));assert.ok(maxError/initialJ<1e-12);
  const source= sum(w.waterSources,s=>s.availableKg),body=sum(w.agents,a=>c.reservoirMassKg(a.id));
  const waste=w.waterTurnover?sum(w.agents,a=>c.wasteMassKg(c.getWaterTurnover(a.id).wasteOwnerId)):0;
  assert.equal(source+body+waste,initialMass.water);
  if(source===0)exhausted??=i;
 }
 return {commits,rejected,relief,loss,lossEvents,search,approach,delivered,lastDelivery,maxFull,discovered:seen.size,drinkers:drinkers.size,firstDrink,exhausted,
  source:sum(w.waterSources,s=>s.availableKg),body:sum(w.agents,a=>c.reservoirMassKg(a.id)),waste:w.waterTurnover?sum(w.agents,a=>c.wasteMassKg(c.getWaterTurnover(a.id).wasteOwnerId)):0,
  zeroCondition:w.agents.filter(a=>a.biology.condition===0).length,meanCondition:sum(w.agents,a=>a.biology.condition)/w.agents.length,maxErrorJ:maxError,trace};
}
test('opt-in configuration, disabled snapshot shape, audit exclusions',()=>{
 const a=make(),b=make({adaptive:false,waterTurnover:false});stepWorld(a);stepWorld(b);assert.equal(snapshot(a),snapshot(b));
 assert.throws(()=>make({drinking:false,waterTurnover:turnover}));assert.throws(()=>make({agentMode:'knowledge',drinking:false,adaptive:true}));
 for(const tickDurationSeconds of [.0001,1.0005,Infinity])assert.throws(()=>make({waterTurnover:turnover,tickDurationSeconds}));
 for(const lossMilligramsPerHour of [-1,.1,Infinity])assert.throws(()=>make({waterTurnover:{lossMilligramsPerHour}}));
 assert.throws(()=>runMotivatedAudit({seed:42,ticks:1,adaptive:true}),/excludes/);
 assert.throws(()=>runDrinkingAudit({seed:42,ticks:1,drinking:base.drinking,waterTurnover:turnover}),/excludes/);
});
test('seed 42 exact autonomous demo and matched enhanced modes with thermal',()=>{
 for(const waterTurnover of [false,turnover])for(const adaptive of [false,true]){
  const w=make({thermal:true,waterTurnover,adaptive}),b=make({thermal:true,waterTurnover,adaptive});
  const r=audit(w,40);for(let i=0;i<40;i++)stepWorld(b);assert.equal(snapshot(w),snapshot(b));
  if(!waterTurnover&&!adaptive){assert.equal(r.commits,14);assert.equal(r.source,13);assert.equal(r.body,7);
   assert.equal(r.trace[3].outcome,'drink');assert.equal(r.trace[4].selected,'explore');}
  console.log('GAIA_SURVIVAL_DEMO '+JSON.stringify({turnover:!!waterTurnover,adaptive,...r}));
 }
});
test('autonomous repeat after actual capacity release and finite exhaustion',()=>{
 const w=make({adaptive:true,waterTurnover:turnover,tickDurationSeconds:3600,perceptionRange:0,
  drinking:{...base.drinking,sources:[{x:24,y:16,massKg:2,temperatureC:20}],bodyCapacityKg:.5}});
 const a=w.agents[0],r=audit(w,60);
 assert.equal(w.consumption.getBody(a.id).lastSequence,4);assert.equal(r.commits,4);
 assert.equal(r.source,0);assert.equal(r.body,0);assert.equal(r.waste,2);
 assert.ok(r.exhausted<60);assert.equal(r.lossEvents,4);
 assert.equal(a.adaptiveState.pending,null);assert.deepEqual(restoreAdaptiveState(JSON.parse(JSON.stringify(a.adaptiveState))),a.adaptiveState);
 assert.throws(()=>resolveAdaptiveFeedback(a.adaptiveState,a.adaptiveFeedback));
 assert.throws(()=>{a.goalState={};});
 console.log('GAIA_SURVIVAL_REPEAT '+JSON.stringify(r));
});
test('fractional intervals, zero movement, replay and no elapsed time for direct drink',()=>{
 const w=make({waterTurnover:{lossMilligramsPerHour:125000},tickDurationSeconds:9.375});
 const a=w.agents[0],s=w.waterSources[0];Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 const q={kind:'drink',targetId:s.id,sequence:1};assert.equal(executeAgentAction(w,a,q).kind,'drink');
 assert.equal(w.consumption.getWaterTurnover(a.id).throughMs,0);
 assert.equal(executeAgentAction(w,a,q).kind,'rejected');
 for(let i=1;i<=3;i++){stepWorld(w);assert.equal(a.lastOutcome.waterTurnover.massKg,i===3?1/1024:0);
  assert.equal(w.consumption.getWaterTurnover(a.id).throughMs,i*9375);}
 assert.throws(()=>w.consumption.advanceWaterTurnover({agentId:a.id,startMs:18750,endMs:28125,expectedInventoryRevision:w.physicalInventory.revision}));
});
test('partial turnover failure halts without retrying a committed drink',()=>{
 const w=make({waterTurnover:turnover,adaptive:true}),a=w.agents[0],s=w.waterSources[0];
 Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 const fn=w.consumption.advanceWaterTurnover;
 w.consumption.advanceWaterTurnover=()=>{throw new RangeError('injected turnover failure');};
 try{assert.throws(()=>stepWorld(w),/injected/);}finally{w.consumption.advanceWaterTurnover=fn;}
 assert.equal(w.enhancedTick.phase,'failed');assert.equal(w.enhancedTick.completedTick,0);
 assert.equal(w.enhancedTick.failure.phase,'turnover');assert.equal(w.consumption.getBody(a.id).lastSequence,1);
 assert.equal(w.consumption.reservoirMassKg(a.id),.5);const before=snapshot(w);
 assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,a,{kind:'drink',targetId:s.id,sequence:2}));
 assert.equal(snapshot(w),before);
});
test('matched seed 7 nearby and distant finite supply matrix',()=>{
 for(const [location,x,y,temp] of [['near',26,17,20],['distant',1,0,30]])for(const waterTurnover of [false,turnover])for(const adaptive of [false,true]){
  const w=createWorld(7,{...base,biology:true,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,eventCapacity:256,
   drinking:{...base.drinking,sources:[{x,y,massKg:7,temperatureC:temp}]},waterTurnover,adaptive});
  const r=audit(w,1000);delete r.trace;
  console.log('GAIA_SURVIVAL_MATRIX '+JSON.stringify({location,turnover:!!waterTurnover,adaptive,...r}));
 }
});
