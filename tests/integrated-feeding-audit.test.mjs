import test from 'node:test';
import assert from 'node:assert/strict';
import {stepWorld,snapshot,executeAgentAction} from '../.sim-test/world.js';
import {auditFeedingWorld,attachFeedingObserver,feedingCapture,feedingRegistry} from '../.sim-test/diagnostics/integrated-feeding-audit.js';
import {auditFeedingBoundary,auditNutritionDrink} from '../.sim-test/diagnostics/nutrition-audit.js';
import {base,foodAt,waterAt,turnover,mixed,make,shortMatrix,extendedMatrix,measure} from '../scripts/benchmark-integrated-feeding.mjs';
const place=(a,s)=>Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
const replay=c=>{const w=make(c);for(let i=0;i<c.ticks;i++)stepWorld(w);return snapshot(w);};
test('independent seed42 demo, four policies, adjacent authority and deterministic full snapshot',()=>{
 for(const [label,c] of shortMatrix().filter(([l])=>l.startsWith('demo'))){
  const r=measure(label,c);assert.equal(r.finalSnapshot,replay(c));assert.ok(r.report.feeds>0);
  assert.equal(r.report.adjacent.biology,560);assert.equal(r.report.adjacent.feeds,r.report.feeds);
 }
});
test('matched mixed and finite exhaustion four-policy World reproduction',()=>{
 for(const [label,c] of shortMatrix().filter(([l])=>!l.startsWith('demo'))){
  const r=measure(label,c);assert.equal(r.finalSnapshot,replay(c));
  assert.ok(r.report.feeds>0&&r.report.drinks>0);
 }
});
test('actual mixed adjacent boundaries, forced rest and independent zero-relief feedback',()=>{
 const w=make({...base,ticks:12,feeding:foodAt(undefined,8,.5,0),drinking:waterAt(undefined,20,1,0),waterTurnover:turnover,adaptive:true,discovery:true,biology:{initial:mixed}});
 for(const a of w.agents)place(a,w.foodSources[0]);w.agents.at(-1).energy=0;
 const r=auditFeedingWorld(w,12,true).report;
 assert.ok(r.feeds>0&&r.drinks>0);assert.equal(r.feeds,r.zeroFeeds);assert.equal(r.drinks,r.zeroDrinks);
 assert.equal(r.hungerRelief,0);assert.equal(r.thirstRelief,0);assert.equal(r.adjacent.biology,168);assert.equal(r.adjacent.positiveLoss+r.adjacent.zeroLoss,168);
 assert.ok(r.mandatoryRest>0);console.log('GAIA_INTEGRATED_FEEDING_FIXTURE '+JSON.stringify({label:'zero-relief',feeds:r.feeds,drinks:r.drinks,adjacent:r.adjacent,mandatoryRest:r.mandatoryRest,final:r.final}));
});
test('stable-ID contention and actual rejected feed boundaries',()=>{
 const w=make({...base,adaptive:true,feeding:foodAt(undefined,.125),drinking:waterAt(),waterTurnover:{lossMilligramsPerHour:0}});
 const [a,b,...rest]=w.agents;place(a,w.foodSources[0]);place(b,w.foodSources[0]);for(const x of rest)Object.assign(x,{energy:0,resting:true});
 w.agents=[b,a,...rest];const r=auditFeedingWorld(w,2,true).report;
 assert.equal(r.feeds,1);assert.equal(r.rejectedFeeds,1);assert.equal(r.adjacent.rejectedFeeds,1);assert.equal(r.final.foodSourceKg,0);
 assert.equal(w.consumption.getNutrition(a.id).lastFeedingSequence,1);assert.equal(w.consumption.getNutrition(b.id).lastFeedingSequence,0);
 console.log('GAIA_INTEGRATED_FEEDING_FIXTURE '+JSON.stringify({label:'contention',winner:a.id,loser:b.id,adjacent:r.adjacent,mandatoryRest:r.mandatoryRest,final:r.final}));
});
test('direct rejection, actual stale request and staged transaction rollback without time advancement',()=>{
 const w=make({...base,drinking:waterAt()}),a=w.agents[0],s=w.foodSources[0],c=w.consumption,inv=w.physicalInventory;
 const action={kind:'feed',targetId:s.id,foodProfileId:s.foodProfileId,sequence:1};
 const request=()=>({kind:'feed',agentId:a.id,sourceOwnerId:'deposit:'+s.id,foodProfileId:s.foodProfileId,massKg:.125,sequence:1,expectedInventoryRevision:inv.revision});
 const attempt=(q,ok=false)=>{const before=feedingCapture(w),r=executeAgentAction(w,a,q),after=feedingCapture(w);assert.equal(r.kind,ok?'feed':'rejected');
  auditFeedingBoundary(before,after,feedingRegistry(w),{...request(),foodProfileId:q.foodProfileId,sourceOwnerId:'deposit:'+q.targetId,sequence:q.sequence,expectedInventoryRevision:before.inventory.revision},r.feeding??null);};
 attempt(action);place(a,s);attempt({...action,foodProfileId:'invalid'});
 const stale=request(),drink={kind:'drink',agentId:a.id,sourceOwnerId:'deposit:'+w.waterSources[0].id,materialId:'water',phase:'liquid',sequence:1,massKg:.5,expectedInventoryRevision:inv.revision};
 let before=feedingCapture(w);const d=c.drink(drink);auditNutritionDrink(before,feedingCapture(w),feedingRegistry(w),drink,d);
 before=feedingCapture(w);assert.throws(()=>c.feed(stale),/Stale/);auditFeedingBoundary(before,feedingCapture(w),feedingRegistry(w),stale,null);
 const transact=inv.transact;inv.transact=function(rev,ops){return transact.call(this,rev,[...ops,{kind:'split',sampleId:Number.MAX_SAFE_INTEGER,massKg:.125}]);};
 try{attempt(action);}finally{delete inv.transact;}
 attempt(action,true);attempt(action);assert.equal(w.tick,0);assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);assert.equal(c.getBody(a.id).lastSequence,1);
 assert.equal(w.history.query({kind:'biology.fed'}).length,1);
});
test('partial tick fail-stop after committed feed, at loss and elapsed biology boundaries',()=>{
 for(const phase of ['turnover','biology']){
  const w=make({...base,drinking:waterAt(),waterTurnover:turnover,adaptive:true}),a=w.agents[0],c=w.consumption;
  place(a,w.foodSources[0]);const method=phase==='turnover'?'advanceWaterTurnover':'advanceIndividual';
  let committed;c[method]=function(){committed=feedingCapture(w);throw Error('QA injected '+phase);};
  const obs=attachFeedingObserver(w);
  try{assert.throws(()=>stepWorld(w),/QA injected/);}finally{obs.detach();delete c[method];}
  assert.deepEqual(feedingCapture(w),committed);assert.equal(w.enhancedTick.phase,'failed');assert.equal(w.enhancedTick.failure.phase,phase);assert.equal(w.enhancedTick.completedTick,0);
  assert.equal(obs.counts.feeds,1);assert.equal(obs.counts.biology,0);assert.equal(c.getNutrition(a.id).lastFeedingSequence,1);assert.equal(c.getBody(a.id).lastSequence,0);
  assert.equal(c.getWaterTurnover(a.id).throughMs,phase==='turnover'?0:60000);
  assert.equal(w.history.query({kind:'biology.fed'}).length,1);
  const saved=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,a,{kind:'feed',targetId:w.foodSources[0].id,sequence:2,foodProfileId:w.foodSources[0].foodProfileId}));assert.equal(snapshot(w),saved);
  console.log('GAIA_INTEGRATED_FEEDING_FIXTURE '+JSON.stringify({label:'fail-'+phase,counts:obs.counts,completedTick:w.enhancedTick.completedTick,sequence:c.getNutrition(a.id).lastFeedingSequence,digestiveKg:c.digestiveMassKg(a.id),cursor:c.getWaterTurnover(a.id).throughMs}));
 }
});

test('actual adjacent positive mixed relief, zero sight and hidden-source noninterference',()=>{
 const w=make({...base,drinking:waterAt(),waterTurnover:turnover,adaptive:true,discovery:true,biology:{initial:mixed}});
 for(const a of w.agents)place(a,w.foodSources[0]);
 const r=auditFeedingWorld(w,4,true).report;
 assert.ok(r.hungerRelief>0&&r.thirstRelief>0);
 assert.equal(r.adjacent.feeds,r.feeds);assert.equal(r.adjacent.drinks,r.drinks);assert.equal(r.adjacent.biology,56);
 assert.equal(r.adjacent.positiveLoss+r.adjacent.zeroLoss,56);
 const z=make({...base,perceptionRange:0,discovery:true,adaptive:true,feeding:foodAt({x:24,y:16})});
 const q=auditFeedingWorld(z,3,true).report;assert.equal(q.feeders,1);assert.equal(q.actual.move??0,0);assert.equal(q.surveyFood,0);
 const a=make({...base,feeding:foodAt({x:30,y:17}),adaptive:true,discovery:true}),b=make({...base,feeding:foodAt({x:22,y:18},4),adaptive:true,discovery:true});
 for(const x of [a,b])place(x.agents[0],{x:26,y:15});
 auditFeedingWorld(a,1,false);auditFeedingWorld(b,1,false);
 assert.deepEqual(a.agents[0].observation.foodSources,[]);assert.deepEqual(b.agents[0].observation.foodSources,[]);
 assert.deepEqual(a.agents[0].decision,b.agents[0].decision);
 assert.deepEqual(a.agents[0].memory.snapshot(),b.agents[0].memory.snapshot());
 assert.deepEqual(a.agents[0].discoveryState,b.agents[0].discoveryState);
 console.log('GAIA_INTEGRATED_FEEDING_FIXTURE '+JSON.stringify({label:'positive-mixed',feeds:r.feeds,drinks:r.drinks,hungerRelief:r.hungerRelief,thirstRelief:r.thirstRelief,adjacent:r.adjacent,zeroSightFeeders:q.feeders,zeroSightMoves:q.actual.move??0}));
});
if(process.env.GAIA_EXTENDED_FEEDING==='1')test('optional extended integrated feeding capture and complete replay',()=>{
 for(const [label,c] of extendedMatrix()){const r=measure(label,c);assert.equal(r.finalSnapshot,replay(c));}
});
