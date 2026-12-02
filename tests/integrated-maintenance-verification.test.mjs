import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {snapshot,stepWorld,executeAgentAction} from '../.sim-test/world.js';
import {setWorldWasteMaintenanceProtections} from '../.sim-test/world-waste-maintenance.js';
import {auditCompletedWorld,reconcileTransaction,replayJournal,totals} from '../scripts/integrated-maintenance-audit.mjs';
import {packMaintenanceEvent,unpackMaintenanceEvent,historyRepresentations} from '../scripts/maintenance-history-encoding.mjs';
import {base,mixed,make,conservative,eager,benchmark,semantic} from '../scripts/benchmark-integrated-maintenance.mjs';

test('chronological mixed recovery: actual feed, drink, turnover, heat and maintenance boundaries',()=>{
 const w=make(mixed,conservative),r=auditCompletedWorld(w,12,{protectAtTick2:setWorldWasteMaintenanceProtections});
 assert.ok(r.calls.some(c=>c.kind==='feed'&&c.receipt));assert.ok(r.calls.some(c=>c.kind==='drink'&&c.receipt));
 assert.equal(r.calls.filter(c=>c.kind==='advanceWaterTurnover').length,168);
 assert.equal(r.calls.filter(c=>c.kind==='advanceIndividual').length,168);
 assert.ok(r.historicalRetired.length>0);assert.ok(r.phases.length>0);
 assert.deepEqual(r.reconstructed,r.final);assert.deepEqual(replayJournal(r.initial,structuredClone(r.transactions)),r.final);
 const fingerprint=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 assert.equal(fingerprint(r.reconstructed),fingerprint(r.final));
 console.log('GAIA_INTEGRATED_MAINTENANCE_REPLAY '+JSON.stringify({actual:fingerprint(r.final),reconstructed:fingerprint(r.reconstructed),revision:r.final.revision,nextSampleId:r.final.nextSampleId,samples:r.final.samples.length,mass:totals(r.final).mass,energyErrorJ:totals(r.final).energy-totals(r.initial).energy}));
 const events=r.archive.filter(e=>e.kind==='inventory.waste_maintenance');
 for(const e of events)assert.deepEqual(unpackMaintenanceEvent(packMaintenanceEvent(e)),e);
 assert.throws(()=>packMaintenanceEvent({...events[0],details:{...events[0].details,unknown:1}}));
 const replay=make(mixed,conservative);
 for(let i=1;i<=12;i++){stepWorld(replay);if(i===2){
  const s=replay.physicalInventory.snapshot().samples.find(x=>x.ownerId.startsWith('waste-water:'));
  setWorldWasteMaintenanceProtections(replay,[s.sampleId]);}}
 assert.equal(snapshot(w),snapshot(replay));
 console.log('GAIA_INTEGRATED_MAINTENANCE_AUDIT '+JSON.stringify({ticks:w.tick,checks:r.checks,skipped:r.skipped,transactions:r.transactions.length,calls:r.calls.length,
 phases:r.phases.length,retiredHistorical:r.historicalRetired.length,maxErrorJ:r.maxErrorJ,revision:r.final.revision,samples:r.final.samples.length}));
});

test('actual second owner rejection retains committed prefix, publishes once, and cannot replay',()=>{
 const w=make(base,{...conservative,minFragmentsPerOwner:2});
 for(const a of w.agents)Object.assign(a,{x:27,y:16,energy:100,resting:false});
 const r=auditCompletedWorld(w,4,{failSecondBatch:true});
 assert.ok(r.expectedFailure);assert.equal(r.phases.length,1);assert.deepEqual(r.reconstructed,r.final);
 const phase=r.phases[0],p=phase.receipt;
 assert.equal(p.status,'partial-failure');assert.equal(p.attempts.length,2);
 assert.equal(p.attempts[0].status,'committed');assert.equal(p.attempts[1].status,'failed');
 assert.equal(p.revisionAfter,p.revisionBefore+1);
 assert.equal(r.calls.filter(c=>c.kind==='advanceIndividual').length,56);
 assert.equal(r.calls.filter(c=>c.kind==='advanceWaterTurnover').length,56);
 assert.deepEqual(unpackMaintenanceEvent(packMaintenanceEvent(r.archive.find(e=>e.kind==='inventory.waste_maintenance'))),
 r.archive.find(e=>e.kind==='inventory.waste_maintenance'));
 const before=snapshot(w);assert.throws(()=>stepWorld(w));assert.throws(()=>executeAgentAction(w,w.agents[0],{kind:'idle'}));
 assert.throws(()=>setWorldWasteMaintenanceProtections(w,[]));assert.equal(snapshot(w),before);
 console.log('GAIA_INTEGRATED_MAINTENANCE_FAILURE '+JSON.stringify({tick:w.tick,combinations:p.combinations,revisionBefore:p.revisionBefore,revisionAfter:p.revisionAfter,failedTransactions:r.transactions.filter(x=>x.failed).length}));
});

test('tiny hot ledger evicts history without erasing independently archived historical transfers',()=>{
 const w=make({...base,eventCapacity:8},eager),r=auditCompletedWorld(w,10);
 assert.ok(r.archive.length>8);assert.deepEqual(w.history.query(),r.archive.slice(-8));
 assert.ok(r.historicalRetired.length>0);
 const storage=historyRepresentations(r.archive,8);
 assert.equal(storage.hotEvents,8);assert.equal(storage.coldEvents,r.archive.length-8);
 const ordinary=make(base,eager);for(let i=0;i<10;i++)stepWorld(ordinary);
 assert.deepEqual(semantic(w),semantic(ordinary));
});

test('zero-loss cadence verifies omitted scheduler calls and no fabricated retirement',()=>{
 const w=make({...base,waterTurnover:{lossMilligramsPerHour:0}},eager),r=auditCompletedWorld(w,4);
 assert.equal(r.checks,4);assert.equal(r.skipped,4);assert.equal(r.phases.length,0);
 assert.equal(r.historicalRetired.length,0);assert.ok(r.transactions.every(t=>!t.ops.some(o=>o.kind==='combine')));
});
test('matched long maintenance profiles, actual event archive and lossless encoding',()=>benchmark({long:true,repeats:1}));

test('legacy maintenance audit rejects isolated solution inventories and composite records before mutation',()=>{
 const config={crystalOwnerId:'solution:crystal',solventOwnerId:'solution:solvent',heatOwnerId:'solution:heat',productOwnerId:'solution:product',productCapacityNg:3_000_000_000_000,pressurePa:100000};
 const inv=PhysicalInventory.initializeSolutionExperiment([
  {ownerId:config.crystalOwnerId,materialId:'sucrose',phase:'solid',massKg:.002,temperatureC:25},
  {ownerId:config.solventOwnerId,materialId:'water',phase:'liquid',massKg:1,temperatureC:25},
  {ownerId:config.heatOwnerId,materialId:'water',phase:'liquid',massKg:.01,temperatureC:30}],config);
 inv.dissolveSucroseLocal({kind:'dissolve-sucrose-local',expectedRevision:0,crystalSampleId:1,solventSampleId:2,heatSampleId:3,
  crystalOwnerId:config.crystalOwnerId,solventOwnerId:config.solventOwnerId,heatOwnerId:config.heatOwnerId,productOwnerId:config.productOwnerId,requestedDissolvedNg:1_000_000_000});
 const actual=inv.solutionSnapshot();assert.ok(actual.samples.some(s=>s.kind==='binary-sucrose-water'));
 assert.throws(()=>inv.snapshot(),/isolated solution experiment/);
 assert.throws(()=>replayJournal(actual,[]),/legacy version-1/);
 assert.throws(()=>totals(actual),/legacy version-1/);
 assert.throws(()=>replayJournal({...actual,version:1},[]),/Unsupported material\/solution/);
 assert.deepEqual(inv.solutionSnapshot(),actual);
 const w=make(base,conservative),prior=snapshot(w),legacy=w.physicalInventory.snapshot();
 assert.deepEqual(replayJournal(legacy,[]),legacy);
 assert.throws(()=>replayJournal({...legacy,referenceChemistry:{}},[]),/legacy version-1/);
 assert.equal(snapshot(w),prior);
});
