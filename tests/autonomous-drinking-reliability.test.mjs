import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../.sim-test/world.js';
import { auditDrinkingWorld, runDrinkingAudit, verifyWaterMovements } from '../.sim-test/diagnostics/drinking-audit.js';
import { runMotivatedAudit } from '../.sim-test/diagnostics/motivated-audit.js';
import { demo, near, dose, thirsty, measure, shortScenarios } from '../scripts/benchmark-drinking.mjs';

test('independent seed42 discovery, approach, drink and reconsideration reproduce exactly',()=>{
 const a=measure('demo',demo), b=runDrinkingAudit(demo),r=a.report,first=r.agents[0];
 assert.deepEqual(a,b);
 assert.equal(first.id,136);
 assert.equal(first.firstDiscoveryTick,2);
 assert.equal(first.firstDrinkTick,4);
 assert.equal(first.firstReconsiderationTick,5);
 assert.equal(r.commits,14);
 assert.equal(r.final.sourceWaterKg,13);
 assert.equal(r.final.retainedWaterKg,7);
});
test('short drinking reliability matrix checks actual transactions, finite sources and saturation',()=>{
 for(const [label,config] of shortScenarios()){
  const {report:r}=measure(label,config);
  assert.equal(Object.values(r.actual).reduce((n,v)=>n+v,0),14*config.ticks);
  assert.equal(r.actual.drink,r.commits);
  assert.deepEqual(r.final.massByMaterialKg,r.initial.massByMaterialKg);
  assert.equal(r.final.sourceWaterKg+r.final.retainedWaterKg,r.initial.sourceWaterKg);
  if(label==='accessible')assert.ok(r.commits>0);
  if(label==='exhaustion'){assert.ok(r.final.sourceWaterKg<config.drinking.doseKg);assert.equal(r.final.retainedWaterKg,1);}
  if(label==='capacity'){assert.ok(r.saturatedAgents>0);assert.ok(r.capacityBlockedTicks>0);}
  if(label==='zero-sight')assert.equal(r.actual.move,0);
 }
});
test('contested last dose is attributed to stable ID, loser gains no mass or relief',()=>{
 const w=createWorld(42,{agentMode:'motivated',resourceMode:'physical',biology:thirsty,tickDurationSeconds:60,perceptionRange:2,
  drinking:dose([{...near,massKg:.5}]),eventCapacity:256});
 const [a,b]=w.agents;
 for(const x of [a,b])Object.assign(x,{x:near.x,y:near.y,energy:100,resting:false});
 for(const x of w.agents.slice(2)){x.energy=0;x.resting=true;}
 w.agents=[b,a,...w.agents.slice(2)];
 const r=auditDrinkingWorld(w,2).report;
 assert.equal(r.commits,1);assert.equal(r.rejectedDrinks,1);
 assert.equal(r.contestedRequests,2);assert.equal(r.contestedRejected,1);
 assert.equal(r.agents.find(x=>x.id===a.id).finalSequence,1);
 assert.equal(r.agents.find(x=>x.id===b.id).finalSequence,0);
 assert.equal(r.agents.find(x=>x.id===b.id).relief,0);
 assert.equal(r.final.sourceWaterKg,0);assert.equal(r.final.retainedWaterKg,.5);
 console.log('GAIA_DRINKING_CONTEST '+JSON.stringify({winner:a.id,loser:b.id,commits:r.commits,rejected:r.rejectedDrinks,sourceKg:r.final.sourceWaterKg,retainedKg:r.final.retainedWaterKg}));
});
test('water movement reconstruction rejects fabricated, reused or missing IDs and changed temperature',()=>{
 const before=[{sampleId:1,ownerId:'deposit:1',massKg:1,materialId:'water',phase:'liquid',temperatureC:20}];
 const after=[{...before[0],massKg:.5},{...before[0],sampleId:2,ownerId:'body-water:2',massKg:.5}];
 const receipt={massKg:.5,sourceOwnerId:'deposit:1',reservoirOwnerId:'body-water:2',movements:[{sourceSampleId:1,transferredSampleId:2,massKg:.5}]};
 verifyWaterMovements(before,after,[receipt],2,3);
 assert.throws(()=>verifyWaterMovements(before,after,[],2,3));
 assert.throws(()=>verifyWaterMovements(before,[after[0],{...after[1],temperatureC:21}],[receipt],2,3));
 assert.throws(()=>verifyWaterMovements(before,after,[{...receipt,movements:[{...receipt.movements[0],transferredSampleId:1}]}],2,3));
});
test('disabled audit remains independent and drinking observer rejects truncated population',()=>{
 assert.throws(()=>runMotivatedAudit({...demo}),/drinking-disabled/);
 const w=createWorld(42,{...demo,agentMode:'motivated',resourceMode:'physical'});
 w.agents=w.agents.slice(0,3);
 assert.throws(()=>auditDrinkingWorld(w,1),/complete drinking-enabled/);
});

test('two differently heated sources, zero-relief commits and exact saturation stay physically accounted',()=>{
 const w=createWorld(42,{agentMode:'motivated',resourceMode:'physical',biology:thirsty,tickDurationSeconds:60,perceptionRange:2,
  drinking:{...dose([{...near,massKg:.5,temperatureC:12},{x:26,y:17,massKg:.5,temperatureC:42}],.5),thirstReliefPerKg:0},eventCapacity:256});
 const [a,b]=w.agents;
 for(const [j,x] of [a,b].entries())Object.assign(x,{x:w.waterSources[j].x,y:w.waterSources[j].y,energy:100,resting:false});
 for(const x of w.agents.slice(2)){x.energy=0;x.resting=true;}
 const r=auditDrinkingWorld(w,1).report;
 assert.equal(r.commits,2);assert.equal(r.zeroReliefDrinks,2);assert.equal(r.relief,0);
 assert.equal(r.final.sourceWaterKg,0);assert.equal(r.final.retainedWaterKg,1);
 assert.equal(r.saturatedAgents,2);assert.ok(r.sources.every(s=>s.firstExhaustedTick===1));
 for(const [j,x] of [a,b].entries()){
  assert.equal(x.lastOutcome.drinking.thirstRelief,0);
  assert.equal(w.physicalInventory.forOwner('body-water:'+x.id)[0].temperatureC,[12,42][j]);
 }
});
