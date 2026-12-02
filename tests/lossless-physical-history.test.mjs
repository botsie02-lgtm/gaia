import test from 'node:test';
import assert from 'node:assert/strict';
import {setWorldWasteMaintenanceProtections} from '../.sim-test/world-waste-maintenance.js';
import {base,mixed,make,eager,conservative} from '../scripts/benchmark-integrated-maintenance.mjs';
import {buildStream,openStream,decodeChunk,digest} from '../scripts/physical-history-chunks.mjs';
import {captureEvidence,buildEvidence,openEvidence,restoreCheckpoint,verifyReferences,assertHistoryScope} from '../scripts/physical-history-evidence.mjs';
import {benchmarkEventArchives,benchmarkEvidence,captureWithMidpoint,budgets,positiveThermalWorld} from '../scripts/benchmark-physical-history.mjs';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {createBiologicalState} from '../.sim-test/biology/index.js';
import {createDigestiveSolventPolicy,scheduleDigestiveSolventInterval} from '../.sim-test/biology/metabolism/solvent-scheduling.js';
import {replayJournal,totals} from '../scripts/integrated-maintenance-audit.mjs';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
const clone=x=>JSON.parse(JSON.stringify(x));

test('chunk rejection: missing, reordered, duplicated, corrupted, incompatible and cross-stream evidence',()=>{
 const w=make(base,eager),captured=captureEvidence(w,6,'rejections');
 const {archive,root}=buildStream('rejections','events',captured.records.events,{chunkSize:4,hotCount:4});
 assert.ok(archive.chunks.length>3);
 assert.deepEqual(openStream(clone(archive),root).rows,captured.records.events);
 const reject=mutate=>{const a=clone(archive);mutate(a);assert.throws(()=>openStream(a,root));};
 reject(a=>a.chunks.splice(1,1));reject(a=>a.chunks.pop());reject(a=>a.chunks.shift());
 reject(a=>[a.chunks[0],a.chunks[1]]=[a.chunks[1],a.chunks[0]]);
 reject(a=>a.chunks[1]=a.chunks[0]);reject(a=>a.chunks.push(a.chunks[0]));
 reject(a=>a.chunks[0].payload='AAAA');reject(a=>a.chunks[0].header.rawBytes++);
 reject(a=>a.manifest.version=2);reject(a=>a.chunks[0].header.version=2);
 reject(a=>a.chunks[0].header.streamId='different-world');
 reject(a=>a.chunks[0].header.codec='future-codec');
 reject(a=>a.chunks[0].header.first++);
 reject(a=>a.chunks[1].header.previous=null);
 reject(a=>a.manifest.count--);
 // Structural rejection even with a recalculated untrusted root.
 const a=clone(archive);a.manifest.version=2;assert.throws(()=>openStream(a,digest(a.manifest)),/|incompatible/);
 const bad=clone(archive.chunks[0]);bad.header.rawBytes=9*1024*1024;bad.hash=digest(bad.header);assert.throws(()=>decodeChunk(bad));
 const invalid=clone(captured.records.events);invalid[1].eventId=invalid[0].eventId;assert.throws(()=>buildStream('rejections','events',invalid));
 const reversed=clone(captured.records.events);reversed.reverse();assert.throws(()=>buildStream('rejections','events',reversed));
 const empty=buildStream('empty','events',[]);assert.deepEqual(openStream(empty.archive,empty.root).rows,[]);
});

test('actual thermal and mixed checkpoints restore exactly; independently reconstruct full and midpoint journal',()=>{
 for(const [id,options,ticks,mid,policy] of [['thermal-evidence',base,24,12,eager],['mixed-evidence',mixed,36,16,conservative]]){
  const captured=captureWithMidpoint({...options,eventCapacity:16},ticks,mid,policy,id);
  assert.ok(captured.records.events.length>16);
  // Natural workloads need not contain thermal commits: check classification
  // of every observed heat operation, including legitimate zero count.
  const heat=captured.records.transactions.filter(t=>t.ops.some(o=>o.kind==='heat')&&!t.failed);
  assert.ok(heat.every(t=>t.heatOutputs?.length===2&&t.receipt.heat.length===1));
  console.log('GAIA_PHYSICAL_HISTORY_NATURAL_HEAT '+JSON.stringify({id,ticks,heat:heat.length,
   published:captured.records.events.filter(e=>e.kind==='thermal.contact').length}));
  assert.ok(captured.historicalRetired.length>0);
  for(const settings of [budgets[0],budgets[1],budgets[3]]){
   const r=benchmarkEvidence(captured,settings);
   assert.equal(r.failures,0);assert.ok(r.historicalRetired>0);assert.equal(r.midpoint.tick,mid);
  }
  const p=buildEvidence(captured,budgets[1]),v=openEvidence(clone(p.archive),p.root);
  assert.deepEqual(v.reference.historicalRetired.sort((a,b)=>a-b),[...captured.historicalRetired].sort((a,b)=>a-b));
  const restored=restoreCheckpoint(p.archive.end,v.records.events);
  assert.equal(restored.restartableWorld,false);assert.equal(restored.ledger.size,16);
  for(const id of v.reference.historicalRetired)assert.equal(restored.inventory.get(id),undefined);
  const bad=clone(p.archive);bad.midpoint.state.positions.transactions--;assert.throws(()=>openEvidence(bad,p.root));
  const incomplete=clone(p.archive);incomplete.streams.transactions.chunks.pop();assert.throws(()=>openEvidence(incomplete,p.root));
  const swapped=clone(p.archive);swapped.streams.transactions=swapped.streams.calls;assert.throws(()=>openEvidence(swapped,p.root));
  const corrupt=clone(v.records);const changed=corrupt.transactions.find(t=>!t.failed&&t.receipt.createdIds.length);
  assert.ok(changed);changed.receipt.createdIds[0]+=100000;
  const badJournal=buildEvidence({...captured,records:corrupt},budgets[1]);assert.throws(()=>openEvidence(badJournal.archive,badJournal.root));
  const refs=clone(v.records);refs.calls[0].txEnd=refs.transactions.length+1;assert.throws(()=>verifyReferences(refs));
 }
});

test('protected historical identity and actual second-batch failure survive archive and forensic checkpoint',()=>{
 const protectedWorld=make(base,conservative);
 const protectedCapture=captureEvidence(protectedWorld,16,'protected',{protectAtTick2:setWorldWasteMaintenanceProtections});
 const p=buildEvidence(protectedCapture,budgets[1]),v=openEvidence(p.archive,p.root);
 for(const id of protectedCapture.end.state.maintenance.protectedSampleIds){assert.ok(v.reconstructed.samples.some(s=>s.sampleId===id));assert.ok(!v.reference.retired.includes(id));}
 assert.ok(protectedCapture.end.state.maintenance.protectedSampleIds.length>0);
 const w=make(base,{...conservative,minFragmentsPerOwner:2});
 for(const a of w.agents)Object.assign(a,{x:27,y:16,energy:100,resting:false});
 const failure=captureEvidence(w,4,'partial-failure',{failSecondBatch:true});
 const row=benchmarkEvidence(failure,budgets[1]);assert.equal(row.failures,1);
 const b=buildEvidence(failure,budgets[1]),r=openEvidence(b.archive,b.root);
 assert.equal(failure.end.state.phase,'failed');assert.equal(r.records.phases.at(-1).receipt.status,'partial-failure');
 assert.equal(r.records.phases.at(-1).receipt.combinations,2);
 assert.equal(restoreCheckpoint(b.archive.end,r.records.events).scheduler,null);
 assert.equal(r.reconstructed.revision,71);
 const absent=clone(r.records);absent.transactions.pop();assert.throws(()=>verifyReferences(absent));
});

test('reproduce twelve actual merged World fixtures and compare four retention budgets on long workloads',()=>{
 const rows=benchmarkEventArchives();assert.equal(rows.length,30);
 for(const r of rows)assert.ok(r.archiveBytes>0&&r.chunks>0);
});

test('positive actual stationary heat transfer is archived and independently replayed across a checkpoint',()=>{
 const captured=captureWithMidpoint({...base,eventCapacity:16},6,3,eager,'positive-thermal',positiveThermalWorld);
 const {records,start,end}=captured;
 const indices=records.transactions.flatMap((t,i)=>t.heatOutputs?.length===2?[i]:[]);
 assert.ok(indices.length>0,'positive fixture must commit actual heat');
 const index=indices[0],t=records.transactions[index],op=t.ops[0];
 assert.equal(t.ops.length,1);assert.equal(op.kind,'heat');
 const before=replayJournal(start.state.inventory,records.transactions.slice(0,index));
 const after=replayJournal(before,[t]);
 const a=before.samples.find(s=>s.sampleId===op.a),b=before.samples.find(s=>s.sampleId===op.b);
 const u=after.samples.find(s=>s.sampleId===op.a),v=after.samples.find(s=>s.sampleId===op.b);
 assert.notEqual(a.temperatureC,b.temperatureC);assert.notEqual(u.temperatureC,a.temperatureC);assert.notEqual(v.temperatureC,b.temperatureC);
 assert.ok(Math.abs(u.temperatureC-v.temperatureC)<Math.abs(a.temperatureC-b.temperatureC));
 assert.ok(Math.abs(t.receipt.heat[0].transferredEnergyJ)>0);
 assert.deepEqual(t.heatOutputs,[u,v].sort((x,y)=>x.sampleId-y.sampleId));
 const pairErrorJ=Math.abs(sensibleEnergyJ(a)+sensibleEnergyJ(b)-sensibleEnergyJ(u)-sensibleEnergyJ(v));
 assert.ok(pairErrorJ<=1e-12*(Math.abs(sensibleEnergyJ(a))+Math.abs(sensibleEnergyJ(b))));
 const published=records.events.flatMap(e=>e.kind==='thermal.contact'?e.details.contacts:[]).find(h=>h.revision===t.receipt.revision);
 assert.ok(published);assert.deepEqual([published.a,published.b,published.beforeAC,published.beforeBC,published.afterAC,published.afterBC],
  [op.a,op.b,a.temperatureC,b.temperatureC,u.temperatureC,v.temperatureC]);
 assert.equal(published.transferredEnergyJ,t.receipt.heat[0].transferredEnergyJ);
 for(const settings of [budgets[0],budgets[1],budgets[3]])assert.equal(benchmarkEvidence(captured,settings).heatTransactions,indices.length);
 const p=buildEvidence(captured,budgets[1]),r=openEvidence(clone(p.archive),p.root);
 assert.deepEqual(r.reconstructed,end.state.inventory);
 assert.equal(r.midpoint.tick,3);
 const corrupt=clone(records);corrupt.transactions[index].heatOutputs[0].massKg+=1;
 const bad=buildEvidence({...captured,records:corrupt},budgets[1]);assert.throws(()=>openEvidence(bad.archive,bad.root));
 console.log('GAIA_PHYSICAL_HISTORY_POSITIVE_HEAT '+JSON.stringify({transactions:indices.length,tick:t.tick,revision:t.rev,operation:op,receipt:t.receipt,before:[a,b],after:[u,v],pairErrorJ,inventoryDigest:digest(r.reconstructed),mass:totals(r.reconstructed).mass}));
});

test('actual isolated candidate solution and digestive solvent scheduling fail preflight without mutation',()=>{
 const ref='calorimetric-reference-candidate-v1';
 const config={referenceId:ref,crystalOwnerId:'solution-candidate:crystal',solventOwnerId:'solution-candidate:solvent',
  heatOwnerId:'solution-candidate:heat',productOwnerId:'solution-candidate:product',productCapacityNg:4e12,pressurePa:100000};
 const i=PhysicalInventory.initializeCandidateSolutionExperiment([
  {ownerId:config.crystalOwnerId,materialId:'sucrose',phase:'solid',massKg:.002,temperatureC:25},
  {ownerId:config.solventOwnerId,materialId:'water',phase:'liquid',massKg:1,temperatureC:25},
  {ownerId:config.heatOwnerId,materialId:'water',phase:'liquid',massKg:.01,temperatureC:30}],config);
 i.dissolveSucroseCandidate({kind:'dissolve-sucrose-candidate',referenceId:ref,expectedRevision:0,crystalSampleId:1,solventSampleId:2,heatSampleId:3,
  crystalOwnerId:config.crystalOwnerId,solventOwnerId:config.solventOwnerId,heatOwnerId:config.heatOwnerId,productOwnerId:config.productOwnerId,requestedDissolvedNg:1e9});
 const before=i.candidateSolutionSnapshot();assert.equal(before.version,3);assert.ok(before.samples.some(s=>s.kind==='binary-sucrose-water'));
 assert.throws(()=>captureEvidence({physicalInventory:i,consumption:null},1,'unsupported'),/isolated solution experiment/);
 assert.deepEqual(i.candidateSolutionSnapshot(),before);
 const A=2,B='body-water:2';
 const inv=PhysicalInventory.initialize([{materialId:'water',phase:'liquid',massKg:.25,ownerId:B,temperatureC:20},
  {materialId:'sucrose',phase:'solid',massKg:.125,ownerId:'digestive-food:2',temperatureC:25}]);
 const c=PhysicalConsumption.initialize(inv,['hub:1'],[{agentId:A,config:{capacityKg:.5,thirstReliefPerKg:1},
  physiology:createBiologicalState({hunger:.75,thirst:.75,fatigue:.25,condition:.875})}],undefined,
  {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:[{agentId:A,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}]},
  [{agentId:A,digestiveCapacityNg:250e9,absorbedCapacityNg:250e9,totalWaterCapacityNg:500e9,rateNgPerHour:625e8}]);
 const policy=createDigestiveSolventPolicy({version:1,agentId:A,solventToFoodPermille:1000,maxTargetNg:250e9,bodyReserveQuanta:64,maxSelections:64});
 const initial={inventory:inv.snapshot(),consumption:c.snapshot()};
 assert.throws(()=>captureEvidence({physicalInventory:inv,consumption:c},1,'unsupported'),/unsupported digestive solvent/);
 assert.deepEqual({inventory:inv.snapshot(),consumption:c.snapshot()},initial);
 const scheduled=scheduleDigestiveSolventInterval(inv,c,policy,{startMs:0,endMs:3600000,expectedInventoryRevision:inv.revision});
 assert.ok(scheduled.receipt.massNg>0);
 const after={inventory:inv.snapshot(),consumption:c.snapshot()};
 assert.throws(()=>assertHistoryScope(inv,c),/unsupported digestive solvent/);
 assert.deepEqual({inventory:inv.snapshot(),consumption:c.snapshot()},after);
 const supported=make(base,eager);assert.doesNotThrow(()=>assertHistoryScope(supported.physicalInventory,supported.consumption));
});
