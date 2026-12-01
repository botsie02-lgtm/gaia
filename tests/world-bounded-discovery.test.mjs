import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {advanceBiology} from '../.sim-test/biology/index.js';
import {restoreAdaptiveState,resolveAdaptiveFeedback} from '../.sim-test/agents/motivations/adaptive.js';
import {getMaterial} from '../.sim-test/materials/index.js';
import {captureTurnover,auditTurnoverBoundary,auditTurnoverDrink,inspectTurnoverBoundary} from '../.sim-test/diagnostics/turnover-audit.js';
import {createHash} from 'node:crypto';
import {restoreDiscoveryState,observeDiscovery,planDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {demo,extendedScenarios,shortScenarios,distant,dose,thirsty} from '../scripts/benchmark-drinking.mjs';
import {nextStep} from '../.sim-test/world.js';
import {auditSurvivalWorld} from '../.sim-test/diagnostics/survival-audit.js';
// World-specific boundary checks reused from world-adaptive-survival.test.mjs;
// the independent turnover auditor itself is unmodified.
const base={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:.95,fatigue:0,condition:1}},
 perceptionRange:2,tickDurationSeconds:60,drinking:{sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6}};
const turnover={lossMilligramsPerHour:500000};
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const make=(opts={})=>createWorld(42,{...base,...opts});
const choice=a=>a.adaptiveArbitration??a.motivation;
const mass=(samples,owner)=>sum(samples.filter(s=>s.ownerId===owner&&s.materialId==='water'),s=>s.massKg);
const energy=s=>sum(s,x=>x.massKg*getMaterial(x.materialId).specificHeatJPerKgK*(x.temperatureC+273.15));
// Test-only observation around the actual synchronous authority calls. No
// production planner, reconstructed intermediate state or replacement authority.
function adjacentObserver(w){
 const c=w.consumption,inv=w.physicalInventory;
 const registry=()=>({owners:[
  {ownerId:'hub:'+w.hub.id,role:'other'},
  ...w.deposits.map(d=>({ownerId:'deposit:'+d.id,role:'other'})),
  ...w.structures.map(s=>({ownerId:'structure:'+s.id,role:'other'})),
  ...w.agents.map(a=>({ownerId:'agent:'+a.id,role:'other'})),
  ...w.waterSources.map(s=>({ownerId:'deposit:'+s.id,role:'potable-source'})),
  ...w.agents.map(a=>({ownerId:'body-water:'+a.id,role:'body-water'})),
  ...w.agents.map(a=>({ownerId:'waste-water:'+a.id,role:'waste-water'})),
 ]});
 const counts={drinks:0,rejectedDrinks:0,losses:0,zeroLosses:0,rejectedLosses:0,biology:0,maxEnergyErrorJ:0};
 const names=['drink','advanceWaterTurnover','advanceIndividual'];
 const originals=Object.fromEntries(names.map(k=>[k,c[k]]));
 const capture=()=>captureTurnover(inv,c,registry());
 const boundaries=new Map();
 const record=(result)=>{counts.maxEnergyErrorJ=Math.max(counts.maxEnergyErrorJ,Math.abs(result.energyErrorJ??0));};
 for(const name of names)c[name]=function(...args){
  const reg=registry(),before=captureTurnover(inv,c,reg);
  const id=name==='advanceIndividual'?args[0]:args[0].agentId;
  let receipt,error,failed=false;
  try{receipt=originals[name].apply(this,args);}catch(e){failed=true;error=e;}
  const after=captureTurnover(inv,c,reg);
  if(name==='drink'){
   const result=auditTurnoverDrink(before,after,reg,args[0],failed?null:receipt);record(result);
   counts[failed?'rejectedDrinks':'drinks']++;
   if(w.enhancedTick.phase==='action'&&!failed)boundaries.set(id,{tick:w.tick,drink:true});
  }else if(name==='advanceWaterTurnover'){
   assert.equal(w.enhancedTick.phase,'turnover');
   const result=auditTurnoverBoundary(before,after,reg,args[0],failed?null:receipt);record(result);
   counts[failed?'rejectedLosses':receipt.massKg>0?'losses':'zeroLosses']++;
   if(!failed)boundaries.set(id,{tick:w.tick,loss:true});
  }else{
   assert.equal(w.enhancedTick.phase,'biology');
   assert.deepEqual(boundaries.get(id),{tick:w.tick,loss:true});
   assert.equal(args[1],w.tickDurationSeconds);
   assert.equal(failed,false);
   assert.deepEqual(after.inventory,before.inventory);
   const expected={...before.consumption,bodies:before.consumption.bodies.map(b=>b.agentId===id?
    {...b,physiology:advanceBiology(b.physiology,args[1],args[2],args[3])}:b)};
   assert.deepEqual(after.consumption,expected);
   counts.biology++;boundaries.delete(id);
  }
  if(failed)throw error;
  return receipt;
 };
 return {counts,capture,registry,restore:()=>{for(const name of names)delete c[name];}};
}
function audit(w,ticks){
 const inv=w.physicalInventory, c=w.consumption, initial=inv.snapshot(), initialJ=energy(initial.samples);
 const totals=s=>Object.fromEntries(['wood','stone','water'].map(m=>[m,sum(s.filter(x=>x.materialId===m),x=>x.massKg)]));
 const initialMass=totals(initial.samples), trace=[], seen=new Set(),drinkers=new Set(),fullRuns=new Map();
 const tracks=new Map(w.agents.map(a=>[a.id,{seen:new Set(),visited:new Set([a.x+':'+a.y]),firstSight:null,firstAvailable:null,firstDrink:null}]));
 let survey=0,surveyRejected=0,revisit=0,noNovel=0,fullTicks=0,voluntaryRest=0,mandatoryRest=0,movesTotal=0,blockedSearch=0,cooldownMoves=0,cooldownNovel=0,peakMemory=0;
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
   const t=tracks.get(a.id),obs=a.observation,known=(sel.base??sel).evaluations.find(e=>e.goal===sel.selectedGoal);
   const novel=obs.terrain.filter(v=>!t.seen.has(v.x+':'+v.y)).length;
   for(const v of obs.terrain)t.seen.add(v.x+':'+v.y);
   if(obs.waterSources.length)t.firstSight??=i;
   if(obs.waterSources.some(s=>s.availableKg>=w.drinking.doseKg))t.firstAvailable??=i;
   if(o.drinking)t.firstDrink??=i;
   if(o.kind==='move'){
    movesTotal++;
    if(known?.feasibility==='search-only'){revisit+=Number(t.visited.has(a.x+':'+a.y));noNovel+=Number(novel===0);}
   }
   t.visited.add(a.x+':'+a.y);
   if(o.kind==='rest'){if(o.reason==='mandatory-rest')mandatoryRest++;else voluntaryRest++;}
   fullTicks+=Number(a.cargo.wood+a.cargo.stone===3);
   peakMemory=Math.max(peakMemory,a.memory.size);assert.ok(a.memory.size<=w.memoryCapacity);
   const cooling=a.adaptiveArbitration?.evaluations.some(e=>(e.goal==='obtain-water'||e.goal==='obtain-food')&&e.blockedUntil!==null&&
     sel.base.evaluations.find(b=>b.goal===e.goal)?.feasibility==='search-only');
   if(cooling){blockedSearch++;cooldownMoves+=Number(o.kind==='move');cooldownNovel+=novel;}
   if(w.discovery){
    const d=a.discoveryState;assert.equal(d.tick,i);assert.equal(d.observerId,a.id);
    assert.deepEqual([d.seen.length,d.coverage.length,d.attempts.length,d.visits.length],[256,64,64,256]);
    assert.deepEqual(d.lastPosition,{x:obs.observer.x,y:obs.observer.y});
    if(a.surveySelection){
     survey++;surveyRejected+=Number(o.kind==='rejected');assert.equal(known.feasibility,'search-only');
     assert.equal(a.surveySelection.goal,sel.selectedGoal);assert.equal(a.surveySelection.tick,i);
     assert.equal(a.decision.action.kind,'move');assert.deepEqual(a.decision.action.to,a.surveySelection.to);
     assert.equal(o.requested,'move');assert.equal(o.kind,'move');assert.deepEqual({x:a.x,y:a.y},a.surveySelection.to);
     assert.equal(Math.abs(a.x-obs.observer.x)+Math.abs(a.y-obs.observer.y),1);
     const current=obs.terrain.find(v=>v.x===a.x&&v.y===a.y);
     const remembered=a.memory.snapshot().entries.find(e=>e.status!=='absent'&&e.value.kind==='terrain'&&e.value.x===a.x&&e.value.y===a.y)?.value;
     assert.ok((current??remembered)&& (current??remembered).terrain!=='water');
     if(w.adaptive)assert.deepEqual(a.adaptiveArbitration.decision,a.decision);
     else assert.deepEqual(known.decision,a.decision);
    }
   }else {assert.equal(a.discoveryState,undefined);assert.equal(a.surveySelection,undefined);}
   if(w.perceptionRange===0){assert.equal(o.kind==='move',false);assert.equal(obs.terrain.length,1);assert.ok(obs.waterSources.every(s=>s.x===obs.observer.x&&s.y===obs.observer.y));}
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
 return {survey,surveyRejected,revisit,noNovel,fullTicks,voluntaryRest,mandatoryRest,movesTotal,blockedSearch,cooldownMoves,cooldownNovel,peakMemory,
  sighted:[...tracks.values()].filter(t=>t.firstSight!==null).length,coverage:[...tracks.values()].reduce((n,t)=>n+t.seen.size,0),
  union:new Set([...tracks.values()].flatMap(t=>[...t.seen])).size,firstAvailable:[...tracks.values()].map(t=>t.firstAvailable),
  firstDrinkByAgent:[...tracks.values()].map(t=>t.firstDrink),
  commits,rejected,relief,loss,lossEvents,search,approach,delivered,lastDelivery,maxFull,discovered:seen.size,drinkers:drinkers.size,firstDrink,exhausted,
  source:sum(w.waterSources,s=>s.availableKg),body:sum(w.agents,a=>c.reservoirMassKg(a.id)),waste:w.waterTurnover?sum(w.agents,a=>c.wasteMassKg(c.getWaterTurnover(a.id).wasteOwnerId)):0,
  zeroCondition:w.agents.filter(a=>a.biology.condition===0).length,meanCondition:sum(w.agents,a=>a.biology.condition)/w.agents.length,maxErrorJ:maxError,trace};
}

test('discovery is independent opt-in and disabled snapshots are unchanged',()=>{
 for(const adaptive of [false,true])for(const waterTurnover of [false,turnover]){
  const a=make({adaptive,waterTurnover}),b=make({adaptive,waterTurnover,discovery:false});
  for(let i=0;i<5;i++){stepWorld(a);stepWorld(b);assert.equal(snapshot(a),snapshot(b));}
 }
 assert.throws(()=>createWorld(42,{discovery:true}),/motivated/);
 assert.throws(()=>make({discovery:'yes'}),/Invalid discovery/);
});
// Recompute the exact observation transition from the prior state and the
// genuine pre-action projection for every individual; only selected proposals
// may change planning fields. Replay the same complete World independently.
function observeReplay(label,options,ticks,forceRest=false){
 const w=make(options),replay=make(options);
 if(forceRest)for(const world of [w,replay])Object.assign(world.agents.at(-1),{energy:12,resting:false});
 const counts={survey:0,other:0,knownApproach:0,mandatoryRest:0,ordinary:0,cooldown:0,drink:0};
 for(let i=1;i<=ticks;i++){
  const previous=w.agents.map(a=>a.discoveryState);
  stepWorld(w);stepWorld(replay);
  for(const [j,a] of w.agents.entries()){
   const observed=observeDiscovery(previous[j],a.observation),sel=choice(a),o=a.lastOutcome;
   const evaluation=(sel.base??sel).evaluations.find(e=>e.goal===sel.selectedGoal);
   if(a.surveySelection){
    const proposal=planDiscovery(a.observation,a.memory.snapshot(),observed);
    assert.deepEqual(a.decision,proposal.decision);assert.deepEqual(a.discoveryState,proposal.nextState);
    assert.equal(evaluation.feasibility,'search-only');assert.equal(o.kind,'move');counts.survey++;
   }else{assert.deepEqual(a.discoveryState,observed);counts.other++;}
   if(sel.selectedGoal==='obtain-water'&&evaluation.feasibility==='requestable'&&o.kind==='move'){
    assert.equal(a.surveySelection,undefined);counts.knownApproach++;
   }
   if(o.kind==='rest'&&o.reason==='mandatory-rest'){assert.equal(a.surveySelection,undefined);counts.mandatoryRest++;}
   if(['gather','explore'].includes(sel.selectedGoal)&&['move','harvest','deliver'].includes(o.kind)){
    assert.equal(a.surveySelection,undefined);counts.ordinary++;
   }
   if(o.kind==='drink'){assert.equal(a.surveySelection,undefined);counts.drink++;}
   const blocked=a.adaptiveArbitration?.evaluations.filter(e=>e.blockedUntil!==null&&
     sel.base.evaluations.find(b=>b.goal===e.goal)?.feasibility==='search-only')??[];
   if(blocked.length){
    assert.ok(!blocked.some(e=>e.goal===sel.selectedGoal));counts.cooldown++;
   }
   assert.equal(a.discoveryState.tick,i);assert.deepEqual(restoreDiscoveryState(JSON.parse(JSON.stringify(a.discoveryState))),a.discoveryState);
  }
  assert.equal(snapshot(w),snapshot(replay));
 }
 console.log('GAIA_DISCOVERY_LIFECYCLE '+JSON.stringify({label,adaptive:!!options.adaptive,ticks,...counts}));
 return counts;
}
test('observation state advances once even for other goals, only selected survey commits planning state',()=>{
 const distantOptions={discovery:true,memoryCapacity:32,drinking:{...base.drinking,sources:[distant(42,20)]}};
 // Diagnose the original 40-tick fixture unchanged, in both policy modes.
 const original=observeReplay('original-distant', {...distantOptions,adaptive:false},40);
 assert.ok(original.survey>0);
 observeReplay('original-distant', {...distantOptions,adaptive:true},40);
 // Different goals must actually be selected, not merely offered. A nearby
 // accessible source supplies known approaches/drinks and post-relief work;
 // one explicitly low-energy individual exercises mandatory rest.
 for(const adaptive of [false,true]){
  const near=observeReplay('near-rest-work',{discovery:true,adaptive},40,true);
  assert.ok(near.survey>0&&near.other>0&&near.knownApproach>0&&near.mandatoryRest>0&&near.ordinary>0&&near.drink>0,JSON.stringify(near));
 }
 const cooling=observeReplay('distant-cooldown',{...distantOptions,adaptive:true},60);
 assert.ok(cooling.survey>0&&cooling.other>0&&cooling.cooldown>0,JSON.stringify(cooling));
});
test('original seed 42 full World demo and matched opt-in configurations',()=>{
 const {seed,ticks,...opts}=demo;
 for(const discovery of [false,true])for(const adaptive of [false,true])for(const waterTurnover of [false,turnover]){
  const w=createWorld(seed,{...opts,agentMode:'motivated',resourceMode:'physical',discovery,adaptive,waterTurnover});
  const r=audit(w,ticks);
  if(!discovery&&!adaptive&&!waterTurnover){assert.equal(r.commits,14);assert.equal(r.source,13);assert.equal(r.body,7);
   assert.equal(r.trace[3].outcome,'drink');assert.equal(r.trace[4].selected,'explore');}
  console.log('GAIA_WORLD_DISCOVERY '+JSON.stringify({label:'demo',discovery,adaptive,turnover:!!waterTurnover,...r,trace:r.trace.slice(0,5)}));
 }
});
test('full World four-policy matrix with and without matched turnover',()=>{
 const extra={ticks:300,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300};
 const hw=createWorld(99),aim={x:Math.floor(hw.width*.2),y:Math.floor(hw.height*.7)};
 const land=hw.terrain.flatMap((v,i)=>v==='water'?[]:[{x:i%hw.width,y:Math.floor(i/hw.width)}]);
 land.sort((a,b)=>Math.abs(a.x-aim.x)+Math.abs(a.y-aim.y)-Math.abs(b.x-aim.x)-Math.abs(b.y-aim.y)||a.y-b.y||a.x-b.x);
 const interior=land.find(p=>nextStep(hw,hw.hub,p));
 const scenarios=[...extendedScenarios().filter(([l])=>l.includes('finite')),shortScenarios().find(([l])=>l==='distant'),
  ['seed99-interior',{...extra,seed:99,drinking:dose([{...interior,massKg:7,temperatureC:20}])}],
  ['seed2026-distant',{...extra,seed:2026,drinking:dose([distant(2026,7)])}],
  shortScenarios().find(([l])=>l==='zero-sight')];
 const selected=process.env.GAIA_EXTENDED_DISCOVERY==='1'?scenarios:scenarios.filter(([label])=>label==='distant'||label==='zero-sight');
 for(const [label,c] of selected)for(const discovery of [false,true])for(const adaptive of [false,true])for(const waterTurnover of [false,turnover]){
  const {seed,ticks,...opts}=c;
  const w=createWorld(seed,{...opts,biology:opts.biology??true,agentMode:'motivated',resourceMode:'physical',eventCapacity:256,discovery,adaptive,waterTurnover});
  const r=audit(w,ticks);delete r.trace;
  if(label==='zero-sight'){assert.equal(r.movesTotal,0);assert.equal(r.survey,0);}
  const digest=createHash('sha256').update(snapshot(w)).digest('hex');
  if(!discovery&&!adaptive&&!waterTurnover){
   if(label==='seed7-finite-near'){assert.equal(r.commits,14);assert.equal(digest,'e2125b867afa4ab72fe6084d4051c9c6af238d9658f12cd899fe84b7899798ff');}
   if(label==='seed7-finite-distant'){assert.equal(r.commits,1);assert.equal(digest,'c901c10d5a43ca30c22d32673c1cf764f1b298a91abaaecf97f8c44a90bc9b1f');}
   if(label==='distant'){assert.equal(r.commits,0);assert.equal(r.search,2463);}
  }
  console.log('GAIA_WORLD_DISCOVERY '+JSON.stringify({label,discovery,adaptive,turnover:!!waterTurnover,snapshotSha256:digest,...r}));
 }
});
test('discovery zero-sight autonomous repeat after actual capacity release and finite exhaustion',()=>{
 const w=make({discovery:true,adaptive:true,waterTurnover:turnover,tickDurationSeconds:3600,perceptionRange:0,
  drinking:{...base.drinking,sources:[{x:24,y:16,massKg:2,temperatureC:20}],bodyCapacityKg:.5}});
 const a=w.agents[0],observer=adjacentObserver(w);let r;
 try{r=audit(w,60);}finally{observer.restore();}
 assert.deepEqual({...observer.counts,maxEnergyErrorJ:0},{drinks:4,rejectedDrinks:0,losses:4,zeroLosses:836,rejectedLosses:0,biology:840,maxEnergyErrorJ:0});
 const final=inspectTurnoverBoundary(observer.capture(),observer.registry());
 assert.equal(final.potableWaterKg,0);assert.equal(final.bodyWaterKg,0);assert.equal(final.wasteWaterKg,2);
 console.log('GAIA_SURVIVAL_ADJACENT '+JSON.stringify({scenario:'repeat',...observer.counts,final}));
 assert.equal(w.consumption.getBody(a.id).lastSequence,4);assert.equal(r.commits,4);
 assert.equal(r.source,0);assert.equal(r.body,0);assert.equal(r.waste,2);
 assert.ok(r.exhausted<60);assert.equal(r.lossEvents,4);
 assert.equal(a.adaptiveState.pending,null);assert.deepEqual(restoreAdaptiveState(JSON.parse(JSON.stringify(a.adaptiveState))),a.adaptiveState);
 assert.throws(()=>resolveAdaptiveFeedback(a.adaptiveState,a.adaptiveFeedback));
 assert.throws(()=>{a.goalState={};});
 console.log('GAIA_SURVIVAL_REPEAT '+JSON.stringify(r));
});
test('discovery partial turnover failure halts without retrying a committed drink',()=>{
 const w=make({discovery:true,waterTurnover:turnover,adaptive:true}),a=w.agents[0],s=w.waterSources[0];
 Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 const observer=adjacentObserver(w),inv=w.physicalInventory,transact=inv.transact;
 // Fail the actual loss transaction, not the scheduler or receipt wrapper.
 let committed;
 inv.transact=function(...args){
  if(w.enhancedTick.phase==='turnover'){committed=observer.capture();throw new RangeError('injected turnover transaction failure');}
  return transact.apply(this,args);
 };
 try{assert.throws(()=>stepWorld(w),/injected/);}finally{delete inv.transact;observer.restore();}
 assert.ok(committed);
 assert.deepEqual(observer.capture(),committed);
 assert.equal(observer.counts.drinks,1);assert.equal(observer.counts.rejectedLosses,1);assert.equal(observer.counts.biology,0);
 assert.equal(w.consumption.getWaterTurnover(a.id).throughMs,0);
 assert.equal(a.adaptiveState.pending.kind,'drink');
 assert.equal(a.adaptiveFeedback,undefined);assert.equal(a.lastOutcome,undefined);
 assert.equal(w.history.query({kind:'biology.drunk'}).length,1);
 assert.equal(w.history.query({kind:'biology.water_lost'}).length,0);
 console.log('GAIA_SURVIVAL_FAIL_STOP '+JSON.stringify({agentId:a.id,sequence:w.consumption.getBody(a.id).lastSequence,thirst:a.biology.thirst,
  throughMs:w.consumption.getWaterTurnover(a.id).throughMs,sourceKg:s.availableKg,bodyKg:w.consumption.reservoirMassKg(a.id),...observer.counts,phase:w.enhancedTick.phase}));
 assert.equal(w.enhancedTick.phase,'failed');assert.equal(w.enhancedTick.completedTick,0);
 assert.equal(w.enhancedTick.failure.phase,'turnover');assert.equal(w.consumption.getBody(a.id).lastSequence,1);
 assert.equal(w.consumption.reservoirMassKg(a.id),.5);const before=snapshot(w);
 assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,a,{kind:'drink',targetId:s.id,sequence:2}));
 assert.equal(snapshot(w),before);
});

test('merged independent integrated survival auditor accepts discovery and adjacent authority calls',()=>{
 for(const adaptive of [false,true]){
  const w=make({discovery:true,adaptive,waterTurnover:turnover,thermal:true,eventCapacity:4096});
  const r=auditSurvivalWorld(w,40,true);
  assert.equal(r.report.drinkers,14);assert.equal(r.report.drinks,14);
  assert.equal(r.report.adjacent.biology,560);
  assert.equal(r.report.adjacent.drinks,14);
  assert.equal(r.report.adjacent.positiveLoss+r.report.adjacent.zeroLoss,560);
  assert.equal(r.report.final.potableWaterKg,13);
  assert.equal(r.report.final.bodyWaterKg+r.report.final.wasteWaterKg,7);
  console.log('GAIA_DISCOVERY_INDEPENDENT '+JSON.stringify({adaptive,drinks:r.report.drinks,adjacent:r.report.adjacent,final:r.report.final}));
 }
});
