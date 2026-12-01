import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,executeAgentAction,snapshot} from '../.sim-test/world.js';
import {auditSurvivalWorld,runSurvivalAudit,attachSurvivalObserver,survivalCapture} from '../.sim-test/diagnostics/survival-audit.js';
import {demo,dose} from '../scripts/benchmark-drinking.mjs';
import {repeat,turnover,shortMatrix,measure} from '../scripts/benchmark-survival.mjs';
function plainReplay(c){
 const {seed,ticks,adjacent,...options}=c;
 const w=createWorld(seed,{...options,agentMode:'motivated',resourceMode:'physical',biology:options.biology??true,eventCapacity:options.eventCapacity??256});
 for(let i=0;i<ticks;i++)stepWorld(w);
 return snapshot(w);
}
const make=(opts={})=>createWorld(42,{...demo,agentMode:'motivated',resourceMode:'physical',waterTurnover:turnover,adaptive:true,...opts});
test('independent repeated autonomous drinking with actual adjacent boundaries',()=>{
 const a=measure('repeat',repeat),r=a.report;
 assert.equal(a.finalSnapshot,plainReplay(repeat));
 assert.equal(r.drinks,4);assert.ok(Math.abs(r.relief-1.35)<=1e-12);assert.equal(r.final.wasteWaterKg,2);
 assert.equal(r.final.bodyWaterKg,0);assert.equal(r.final.potableWaterKg,0);
 assert.deepEqual(r.trace.filter(t=>t.drink).map(t=>t.tick),[1,2,4,6]);
 assert.equal(r.adjacent.biology,840);assert.equal(r.adjacent.positiveLoss,4);assert.equal(r.adjacent.zeroLoss,836);
});
test('four modes, two seeds, actual geographic novelty and complete deterministic replay',()=>{
 for(const [label,c] of shortMatrix()){
  const a=measure(label,c),r=a.report;
  assert.equal(a.finalSnapshot,plainReplay(c));
  assert.equal(r.observedTiles-r.repeatedTiles,r.individualSight);
  assert.equal(Object.values(r.moves).reduce((n,m)=>n+m.moves,0),r.actual.move??0);
  assert.equal(r.newSightTicks+r.repeatedSightTicks,c.ticks*14);
  if(label.startsWith('demo')){assert.equal(r.drinks,14);assert.equal(r.discovered,14);assert.equal(r.adjacent.biology,560);}
 }
});
test('actual contention, mandatory rest and zero-movement intervals in adjacent audit',()=>{
 const w=make({thermal:false,waterTurnover:{lossMilligramsPerHour:0},drinking:dose([{x:27,y:16,massKg:.5,temperatureC:20}])});
 const [a,b,...others]=w.agents,s=w.waterSources[0];
 for(const x of [a,b])Object.assign(x,{x:s.x,y:s.y,energy:100,resting:false});
 for(const x of others)Object.assign(x,{energy:0,resting:true});
 w.agents=[b,a,...others];
 const r=auditSurvivalWorld(w,1,true).report;
 assert.equal(r.drinks,1);assert.equal(r.rejectedDrinks,1);assert.equal(r.contestedRejected,1);
 assert.equal(r.adjacent.rejectedDrinks,1);assert.equal(r.adjacent.zeroLoss,14);assert.equal(r.mandatoryRest,12);
 assert.equal(a.lastOutcome.kind,'drink');assert.equal(b.lastOutcome.kind,'rejected');assert.equal(b.adaptiveFeedback.drink,undefined);
 console.log('GAIA_INTEGRATED_CONTEST '+JSON.stringify({winner:a.id,loser:b.id,mandatoryRest:r.mandatoryRest,...r.adjacent}));
});
test('fail-stop after committed drink and failed real loss transaction',()=>{
 const w=make({thermal:false}),a=w.agents[0],s=w.waterSources[0];Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 const o=attachSurvivalObserver(w),inv=w.physicalInventory,original=inv.transact;let committed;
 inv.transact=function(...args){if(w.enhancedTick.phase==='turnover'){committed=survivalCapture(w);throw Error('QA injected loss failure');}return original.apply(this,args);};
 try{assert.throws(()=>stepWorld(w),/QA injected/);}finally{delete inv.transact;o.detach();}
 assert.deepEqual(survivalCapture(w),committed);assert.equal(w.enhancedTick.failure.phase,'turnover');
 assert.equal(w.enhancedTick.completedTick,0);assert.equal(o.counts.drinks,1);assert.equal(o.counts.rejectedLoss,1);assert.equal(o.counts.biology,0);
 assert.equal(w.consumption.getBody(a.id).lastSequence,1);assert.equal(w.consumption.getWaterTurnover(a.id).throughMs,0);
 assert.equal(w.history.query({kind:'biology.drunk'}).length,1);assert.equal(w.history.query({kind:'biology.water_lost'}).length,0);
 const before=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,a,{kind:'drink',targetId:s.id,sequence:1}));
 assert.throws(()=>executeAgentAction(w,a,{kind:'drink',targetId:s.id,sequence:2}));assert.equal(snapshot(w),before);
 console.log('GAIA_INTEGRATED_FAILURE '+JSON.stringify({phase:w.enhancedTick.failure.phase,completedTick:w.enhancedTick.completedTick,bodyKg:w.consumption.reservoirMassKg(a.id),sequence:w.consumption.getBody(a.id).lastSequence,...o.counts}));
});
test('failure after actual loss but before elapsed physiology halts without replay',()=>{
 const w=make({thermal:false}),a=w.agents[0],s=w.waterSources[0],c=w.consumption;
 Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 c.advanceIndividual=function(){throw Error('QA injected biology failure');};
 const o=attachSurvivalObserver(w);
 try{assert.throws(()=>stepWorld(w),/QA injected biology/);}finally{o.detach();delete c.advanceIndividual;}
 assert.equal(w.enhancedTick.failure.phase,'biology');assert.equal(w.enhancedTick.completedTick,0);
 assert.equal(o.counts.drinks,1);assert.equal(o.counts.positiveLoss,1);assert.equal(o.counts.rejectedBiology,1);
 assert.equal(c.getBody(a.id).lastSequence,1);assert.equal(c.getWaterTurnover(a.id).throughMs,60000);
 assert.equal(c.getBody(a.id).physiology.thirst,.95-.8);assert.equal(a.adaptiveState.pending.kind,'drink');
 const before=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,a,{kind:'drink',targetId:s.id,sequence:2}));assert.equal(snapshot(w),before);
 console.log('GAIA_INTEGRATED_FAILURE '+JSON.stringify({phase:w.enhancedTick.failure.phase,completedTick:0,bodyKg:c.reservoirMassKg(a.id),sequence:1,...o.counts}));
});

test('physical zero-relief drinking does not count as adaptive survival success',()=>{
 const w=make({thermal:false,drinking:{...dose([{x:27,y:16,massKg:.5,temperatureC:20}]),thirstReliefPerKg:0}});
 const a=w.agents[0],s=w.waterSources[0];Object.assign(a,{x:s.x,y:s.y,energy:100,resting:false});
 for(const x of w.agents.slice(1))Object.assign(x,{energy:0,resting:true});
 const r=auditSurvivalWorld(w,1,true).report;
 assert.equal(r.drinks,1);assert.equal(r.zeroRelief,1);assert.equal(r.relief,0);
 assert.equal(a.adaptiveFeedback.drink.relief,0);
 assert.equal(a.adaptiveState.evidence.find(e=>e.goal==='obtain-water').successes,0);
 assert.equal(r.final.potableWaterKg,0);
 assert.equal(r.final.bodyWaterKg+r.final.wasteWaterKg,.5);
});
