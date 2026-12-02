import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,nextStep,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {createHash} from 'node:crypto';
import {extendedScenarios,shortScenarios,distant,dose,thirsty,demo} from '../scripts/benchmark-drinking.mjs';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {observeDiscovery} from '../.sim-test/agents/navigation/discovery.js';
import {decideSearchRecovery,restoreSearchRecoveryState,resolveSearchRecoveryFeedback} from '../.sim-test/agents/motivations/search-recovery.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {individualFeeding} from '../.sim-test/world-feeding.js';
import {captureNutrition,auditFeedingBoundary,auditNutritionDrink,auditNutritionTurnover,auditNutritionTime} from '../.sim-test/diagnostics/nutrition-audit.js';
const totals=w=>{const t={};for(const s of w.physicalInventory.snapshot().samples)t[s.materialId]=(t[s.materialId]??0)+s.massKg;return t;};
const energy=w=>w.physicalInventory.snapshot().samples.reduce((n,s)=>n+sensibleEnergyJ(s),0);
const modes=[['O',{}],['D',{discovery:true}],['AD',{discovery:true,adaptive:true}],['R',{discovery:true,adaptive:true,searchRecovery:true}]];
const recovery=modes[3][1];
function scenarios(){
 const extra={ticks:300,biology:thirsty,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300};
 const w=createWorld(99),aim={x:Math.floor(w.width*.2),y:Math.floor(w.height*.7)};
 const land=w.terrain.flatMap((v,i)=>v==='water'?[]:[{x:i%w.width,y:Math.floor(i/w.width)}]);
 land.sort((a,b)=>Math.abs(a.x-aim.x)+Math.abs(a.y-aim.y)-Math.abs(b.x-aim.x)-Math.abs(b.y-aim.y)||a.y-b.y||a.x-b.x);
 const interior=land.find(p=>nextStep(w,w.hub,p));
 return [...extendedScenarios().filter(([l])=>l.includes('finite')),shortScenarios().find(([l])=>l==='distant'),
 ['99-interior',{...extra,seed:99,drinking:dose([{...interior,massKg:7,temperatureC:20}])}],
 ['2026-distant',{...extra,seed:2026,drinking:dose([distant(2026,7)])}],
 ['42-held-out',{...extra,seed:42,drinking:dose([distant(42,7)])}],
 ['19-held-out',{...extra,seed:19,drinking:dose([distant(19,7)])}],
 ['unavailable',{...extra,seed:42,drinking:false}],
 ['exhaustion',shortScenarios().find(([l])=>l==='exhaustion')[1]],
 ['demo',demo]];
}
function make(c,options={}){
 const {seed,ticks,...opts}=c;
 return createWorld(seed,{...opts,biology:opts.biology??true,agentMode:'motivated',resourceMode:'physical',
 eventCapacity:256,...options});
}
function measure(w,ticks,step){
 const tracks=w.agents.map(a=>({seen:new Set(),visited:new Set([a.x+':'+a.y]),full:0}));
 const r={drinkers:0,drinks:0,relief:0,firstDrink:null,union:0,individual:0,moves:0,revisits:0,
 search:0,searchRevisit:0,searchNoNovel:0,blockedSearch:0,blockedRest:0,blockedWork:0,blockedExplore:0,
 blockedNovel:0,mandatoryRest:0,voluntaryRest:0,fullTicks:0,maxFull:0,delivered:0,harvest:0,
 knownApproach:0,persist:0,desiredWater:0,zeroCondition:0,meanCondition:0,zeroTicks:0,rejected:0,sourceKg:null};
 const drinkers=new Set(),feeders=new Set(),union=new Set();
 Object.assign(r,{feeders:0,feeds:0,hungerRelief:0,firstFeed:null,foodKg:null,foodSearch:0,waterSearch:0,foodApproach:0,zeroReliefFeeds:0,zeroReliefDrinks:0,progress:null});
 const initial=totals(w),initialJ=energy(w);let maxErrorJ=0;
 for(let i=1;i<=ticks;i++){
  const prior=w.agents.map(a=>a.cargo.wood+a.cargo.stone);
  const choices=step(w);
  for(const [j,a] of w.agents.entries()){
   const s=choices?.[j]??a.recoveryArbitration??a.adaptiveArbitration??a.motivation,o=a.lastOutcome,t=tracks[j];
   const observation=a.observation;
   const e=(s.base??s).evaluations.find(e=>e.goal===s.selectedGoal);
   const novel=observation.terrain.filter(v=>!t.seen.has(v.x+':'+v.y)).length;
   for(const v of observation.terrain){const k=v.x+':'+v.y;t.seen.add(k);union.add(k);}
   const blocked=s.evaluations.some(e=>e.blockedUntil!=null&&(s.base??s).evaluations.find(b=>b.goal===e.goal)?.feasibility==='search-only');
   if(blocked){r.blockedSearch++;r.blockedNovel+=novel;r.blockedRest+=Number(o.kind==='rest');r.blockedWork+=Number(s.selectedGoal==='gather');r.blockedExplore+=Number(s.selectedGoal==='explore');}
   r.persist+=Number(s.reason==='persist');r.desiredWater+=Number(s.desiredGoal==='obtain-water');
   if(o.kind==='move'){
    r.moves++;const repeated=t.visited.has(a.x+':'+a.y);r.revisits+=Number(repeated);
    if(e?.feasibility==='search-only'){r.search++;r[s.selectedGoal==='obtain-food'?'foodSearch':'waterSearch']++;r.searchRevisit+=Number(repeated);r.searchNoNovel+=Number(novel===0);}
    else if(s.selectedGoal==='obtain-water')r.knownApproach++;
    else if(s.selectedGoal==='obtain-food')r.foodApproach++;
   }
   t.visited.add(a.x+':'+a.y);
   if(o.kind==='drink'){drinkers.add(a.id);r.drinks++;r.relief+=o.drinking.thirstRelief;r.firstDrink??=i;r.zeroReliefDrinks+=Number(o.drinking.thirstRelief===0);}
   if(o.kind==='feed'){feeders.add(a.id);r.feeds++;r.hungerRelief+=o.feeding.hungerRelief;r.firstFeed??=i;r.zeroReliefFeeds+=Number(o.feeding.hungerRelief===0);}
   if(w.searchRecovery){assert.equal(a.recoveryState.pending,null);assert.equal(a.adaptiveState,a.recoveryState.adaptive);assert.equal(a.goalState,a.adaptiveState.commitment);assert.equal(a.adaptiveState.lastTick,i);assert.equal(a.discoveryState.tick,i);assert.equal(a.adaptiveFeedback.actual,o.kind);assert.equal(a.adaptiveFeedback.drink?.relief,o.drinking?.thirstRelief);assert.equal(a.adaptiveFeedback.feed?.relief,o.feeding?.hungerRelief);if(o.kind==='move')assert.deepEqual(a.adaptiveFeedback.movedTo,{x:a.x,y:a.y});else assert.equal(a.adaptiveFeedback.movedTo,undefined);}
   assert.ok(a.memory.size<=w.memoryCapacity);
   if(o.kind==='rest')r[o.reason==='mandatory-rest'?'mandatoryRest':'voluntaryRest']++;
   if(o.kind==='deliver')r.delivered+=prior[j];
   if(o.kind==='harvest')r.harvest++;
   if(o.kind==='rejected')r.rejected++;
   if(a.cargo.wood+a.cargo.stone===3){r.fullTicks++;t.full++;}else t.full=0;
   r.maxFull=Math.max(r.maxFull,t.full);r.zeroTicks+=Number(a.biology.condition===0);
  }
  assert.deepEqual(totals(w),initial);maxErrorJ=Math.max(maxErrorJ,Math.abs(energy(w)-initialJ));assert.ok(maxErrorJ<=1e-12*Math.max(1,initialJ));
 }
 r.maxErrorJ=maxErrorJ;r.mass=initial;r.feeders=feeders.size;r.foodKg=w.foodSources?.reduce((n,s)=>n+s.availableKg,0)??null;
 if(w.feeding)assert.equal(r.foodKg+w.agents.reduce((n,a)=>n+w.consumption.digestiveMassKg(a.id),0),initial.sucrose);
 if(w.drinking)assert.equal(w.waterSources.reduce((n,s)=>n+s.availableKg,0)+w.agents.reduce((n,a)=>n+w.consumption.reservoirMassKg(a.id)+(w.waterTurnover?w.consumption.wasteMassKg(w.consumption.getWaterTurnover(a.id).wasteOwnerId):0),0),initial.water);
 if(w.searchRecovery)r.progress=w.agents.reduce((p,a)=>({novel:p.novel+a.recoveryState.novelSurveys,approach:p.approach+a.recoveryState.approachingSurveys,repeated:p.repeated+a.recoveryState.repeatedSurveys}),{novel:0,approach:0,repeated:0});
 r.drinkers=drinkers.size;r.union=union.size;r.individual=tracks.reduce((n,t)=>n+t.seen.size,0);
 r.meanCondition=w.agents.reduce((n,a)=>n+a.biology.condition,0)/w.agents.length;
 r.zeroCondition=w.agents.filter(a=>a.biology.condition===0).length;
 r.sourceKg=w.waterSources?.reduce((n,s)=>n+s.availableKg,0)??null;
 return r;
}

const food={sources:[{x:27,y:16,materialId:F.materialId,foodProfileId:F.id,massKg:8,temperatureC:25}],biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:6.4};
const water={sources:[{x:27,y:16,massKg:20,temperatureC:20}],doseKg:.5,bodyCapacityKg:1,thirstReliefPerKg:1.6};
const mixed={seed:42,ticks:200,biology:{initial:{hunger:.95,thirst:.95,fatigue:0,condition:1}},perceptionRange:2,memoryCapacity:32,tickDurationSeconds:60,feeding:food,drinking:water};
const choose=a=>a.recoveryArbitration??a.adaptiveArbitration??a.motivation;
const registry=w=>({owners:[
 {ownerId:'hub:'+w.hub.id,roles:['other']},...w.deposits.map(d=>({ownerId:'deposit:'+d.id,roles:['other']})),
 ...w.structures.map(s=>({ownerId:'structure:'+s.id,roles:['other']})),
 ...w.agents.map(a=>({ownerId:'agent:'+a.id,roles:['other']})),
 ...(w.waterSources??[]).map(s=>({ownerId:'deposit:'+s.id,roles:['potable-source']})),
 ...(w.foodSources??[]).map(s=>({ownerId:'deposit:'+s.id,roles:['food-source']})),
 ...w.agents.map(a=>({ownerId:'body-water:'+a.id,roles:['body-water']})),
 ...(w.feeding?w.agents.map(a=>({ownerId:'digestive-food:'+a.id,roles:['digestive-food']})):[]),
 ...(w.waterTurnover?w.agents.map(a=>({ownerId:'waste-water:'+a.id,roles:['waste-water']})):[])
]});
function adjacent(w){
 const c=w.consumption,inv=w.physicalInventory,counts={feed:0,drink:0,advanceWaterTurnover:0,advanceIndividual:0,rejected:0};
 const names=Object.keys(counts).filter(k=>k!=='rejected');
 const capture=()=>captureNutrition(inv,c,registry(w));
 for(const name of names){const original=c[name];c[name]=function(...args){
  const reg=registry(w),before=capture();let receipt,error;
  try{receipt=original.apply(this,args);}catch(e){error=e;}
  const after=capture();
  if(name==='feed')auditFeedingBoundary(before,after,reg,args[0],receipt??null);
  else if(name==='drink')auditNutritionDrink(before,after,reg,args[0],receipt??null);
  else if(name==='advanceWaterTurnover')auditNutritionTurnover(before,after,reg,args[0],receipt??null);
  else{assert.ifError(error);auditNutritionTime(before,after,reg,...args);}
  counts[name]++;if(error){counts.rejected++;throw error;}return receipt;
 };}
 return {counts,capture,detach(){for(const n of names)delete c[n];}};
}
test('opt-in validation and exact disabled snapshots',()=>{
 for(const [mode,flags] of modes.slice(0,3)){
  const a=make(mixed,flags),b=make(mixed,{...flags,searchRecovery:false});
  for(let i=0;i<10;i++){stepWorld(a);stepWorld(b);assert.equal(snapshot(a),snapshot(b));}
 }
 assert.throws(()=>make(mixed,{searchRecovery:true}),/requires adaptive/);
 assert.throws(()=>make(mixed,{adaptive:true,searchRecovery:true}),/requires adaptive/);
 assert.throws(()=>make(mixed,{discovery:true,searchRecovery:true}),/requires adaptive/);
 assert.throws(()=>make(mixed,{...recovery,searchRecovery:'yes'}),/Invalid search recovery/);
});
test('one actual observation, selected proposal and exact recovery feedback; replay and adjacent physical audit',()=>{
 const c={...mixed,ticks:40},w=make(c,{...recovery,thermal:true,waterTurnover:{lossMilligramsPerHour:500000}}),b=make(c,{...recovery,thermal:true,waterTurnover:{lossMilligramsPerHour:500000}});
 const audit=adjacent(w);
 for(let i=1;i<=c.ticks;i++){
  const prior=w.agents.map(a=>({recovery:a.recoveryState,discovery:a.discoveryState,own:{energy:a.energy,resting:a.resting,cargo:{...a.cargo}},biology:a.biology,drinking:individualDrinking(w,a),feeding:individualFeeding(w,a),waterSeq:w.consumption.getBody(a.id).lastSequence,foodSeq:w.consumption.getNutrition(a.id).lastFeedingSequence}));
  stepWorld(w);stepWorld(b);
  for(const [j,a] of w.agents.entries()){
   const p=prior[j],o=a.lastOutcome,observed=observeDiscovery(p.discovery,a.observation);
   const result=decideSearchRecovery({observation:a.observation,memory:a.memory.snapshot(),own:p.own,biology:p.biology,biologyConfig:w.biology.config,policy:{width:w.width,height:w.height,cargoLimit:3},drinking:p.drinking,feeding:p.feeding,previous:p.recovery.adaptive.commitment},p.recovery,observed,w.motivationConfig,w.searchRecovery);
   assert.deepEqual(a.decision,result.decision);assert.deepEqual(a.discoveryState,result.discoveryState);
   assert.equal(a.recoveryArbitration.surveyPlanned,result.discoveryState!==observed);
   assert.deepEqual(a.recoveryState,resolveSearchRecoveryFeedback(result.nextState,a.adaptiveFeedback));
   assert.deepEqual(restoreSearchRecoveryState(JSON.parse(JSON.stringify(a.recoveryState))),a.recoveryState);
   assert.equal(a.adaptiveState,a.recoveryState.adaptive);assert.equal(a.goalState,a.adaptiveState.commitment);
   assert.equal(a.adaptiveArbitration,undefined);assert.equal(a.surveySelection,undefined);
   assert.equal(w.consumption.getBody(a.id).lastSequence,p.waterSeq+Number(!!o.drinking));
   assert.equal(w.consumption.getNutrition(a.id).lastFeedingSequence,p.foodSeq+Number(!!o.feeding));
   assert.throws(()=>resolveSearchRecoveryFeedback(a.recoveryState,a.adaptiveFeedback));
  }
  assert.equal(snapshot(w),snapshot(b));
 }
 audit.detach();assert.equal(audit.counts.advanceIndividual,560);assert.equal(audit.counts.advanceWaterTurnover,560);
 assert.ok(audit.counts.feed>0&&audit.counts.drink>0);assert.throws(()=>{w.agents[0].adaptiveState={};});assert.throws(()=>{w.agents[0].goalState={};});
 console.log('GAIA_WORLD_RECOVERY_BOUNDARY '+JSON.stringify(audit.counts));
});
test('full World named and held-out comparisons, default recovery tuning',()=>{
 for(const [label,c] of scenarios())for(const [mode,flags] of modes){
  const w=make(c,flags),r=measure(w,c.ticks,stepWorld);
  if(label==='seed7-finite-distant'&&mode!=='R')assert.deepEqual([r.drinkers,r.union,r.fullTicks,r.blockedSearch],{O:[1,1725,1234,0],D:[8,1768,3707,0],AD:[0,1489,11225,7247]}[mode]);
  if(label==='seed7-finite-near'&&mode!=='R')assert.equal(r.drinkers,14);
  if(label==='demo'&&mode==='O')assert.equal(r.drinks,14);
  console.log('GAIA_WORLD_RECOVERY '+JSON.stringify({label,mode,ticks:c.ticks,...r,sha256:createHash('sha256').update(snapshot(w)).digest('hex')}));
 }
});
test('food-only, co-located and separated food/water full World comparisons',()=>{
 for(const [label,c] of [
 ['food-only',{...mixed,drinking:false,biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}}}],
 ['co-located',mixed],
 ['separated',{...mixed,feeding:{...food,sources:[{...food.sources[0],x:24,y:18}]},drinking:{...water,sources:[distant(42,20)]}}]
 ])for(const [mode,flags] of modes){
  const w=make(c,flags),r=measure(w,c.ticks,stepWorld);
  console.log('GAIA_WORLD_RECOVERY_MIXED '+JSON.stringify({label,mode,ticks:c.ticks,...r}));
 }
});
test('zero sight, finite capacity, contention and actual source restriction',()=>{
 const c={...mixed,perceptionRange:0,feeding:{...food,digestiveCapacityKg:.125,sources:[{...food.sources[0],x:24,y:16,massKg:.125}]},drinking:{...water,bodyCapacityKg:.5,sources:[{x:24,y:16,massKg:1,temperatureC:20}]}};
 const w=make(c,recovery),[a,b]=w.agents;Object.assign(b,{x:a.x,y:a.y,energy:100,resting:false});
 for(const x of w.agents.slice(2)){x.energy=0;x.resting=true;}
 const observer=adjacent(w);
 for(let i=0;i<40;i++){stepWorld(w);assert.ok(w.agents.every(x=>x.lastOutcome.kind!=='move'&&!x.recoveryArbitration.surveyPlanned));}
 observer.detach();
 assert.equal(w.consumption.getBody(a.id).lastSequence,1);assert.equal(w.consumption.getNutrition(a.id).lastFeedingSequence,1);
 assert.equal(w.consumption.getNutrition(b.id).lastFeedingSequence,0);assert.equal(w.consumption.digestiveMassKg(a.id),.125);
 assert.equal(w.consumption.reservoirMassKg(a.id),.5);assert.equal(w.foodSources[0].availableKg,0);
 console.log('GAIA_WORLD_RECOVERY_ZERO '+JSON.stringify(observer.counts));
});
test('recovery fail-stop after a genuine committed feed and subsequent failure',()=>{
 const w=make({...mixed,biology:{initial:{hunger:.95,thirst:0,fatigue:0,condition:1}}},{...recovery,waterTurnover:{lossMilligramsPerHour:500000}});
 const a=w.agents[0],s=w.foodSources[0],c=w.consumption;
 Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 let committed;
 c.advanceWaterTurnover=function(){committed=c.snapshot();throw Error('injected turnover failure');};
 try{assert.throws(()=>stepWorld(w),/injected/);}finally{delete c.advanceWaterTurnover;}
 assert.deepEqual(c.snapshot(),committed);assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);
 assert.equal(c.getBody(a.id).lastSequence,0);assert.equal(c.getWaterTurnover(a.id).throughMs,0);
 assert.equal(a.recoveryState.adaptive.pending.kind,'feed');assert.equal(a.adaptiveFeedback,undefined);
 assert.equal(a.lastOutcome,undefined);assert.equal(w.enhancedTick.phase,'failed');assert.equal(w.enhancedTick.completedTick,0);
 const saved=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,a,{kind:'feed',targetId:s.id,foodProfileId:F.id,sequence:1}));assert.equal(snapshot(w),saved);
});
