import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeFrames,readFrames,proposalDelta,replayProposalDelta,fingerprint} from '../scripts/composite-history-probe.mjs';
import {proposeDigestiveDissolution,restoreCompositeProposal} from '../.sim-test/chemistry/biological-composite-proposal.js';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {createWorld,executeAgentAction} from '../.sim-test/world.js';
import {auditWorldSolvent} from '../scripts/world-digestive-solvent-audit.mjs';
import {replayJournal} from '../scripts/integrated-maintenance-audit.mjs';
function temporary(fn){const dir=fs.mkdtempSync(join(tmpdir(),'gaia-014-'));try{return fn(dir);}finally{fs.rmSync(dir,{recursive:true,force:true});}}
const scope='prospective-composite-v1';
test('prospective repeated formation delta reconstruction never confers authority',()=>temporary(dir=>{
 const pure=(sampleId,ownerId,materialId,phase,massKg,temperatureC=25)=>({sampleId,ownerId,materialId,phase,massKg,temperatureC});
 const s={schemaVersion:1,kind:'prospective-digestive-inventory-scope',lifecycleId:'fixture:1',revision:9,nextSampleId:10,
  policy:{individualId:7,heatOwnerId:'prospective-heat:fixture',compositeCapacityNg:2e12,combinedCapacityNg:3e12,minimumFreeSolventNg:0},
  samples:[pure(1,'digestive-food:7','sucrose','solid',.25),pure(2,'metabolism-digestive-solvent:7','water','liquid',.5),
   pure(3,'prospective-heat:fixture','water','liquid',1,30),pure(4,'metabolism-digestive-solvent:7','water','liquid',.5)]};
 const q={lifecycleId:s.lifecycleId,expectedRevision:9,crystalId:1,solventId:2,heatId:3,dissolvedNg:125e9};
 const a=proposeDigestiveDissolution(s,q),b=proposeDigestiveDissolution(a.after,{...q,expectedRevision:10,solventId:4});
 const deltas=[proposalDelta(a),proposalDelta(b)],path=join(dir,'proposals');
 const root=writeFrames(path,scope,'proposal-deltas',deltas);
 let current=restoreCompositeProposal(s),i=0,mid;
 for(const d of readFrames(path,root)){current=restoreCompositeProposal(replayProposalDelta(current,d));if(++i===1)mid=current;}
 assert.deepEqual(mid,a.after);assert.deepEqual(current,b.after);assert.deepEqual(current.samples.map(x=>x.sampleId),[3,10,11]);
 assert.deepEqual(replayProposalDelta(mid,deltas[1]),current);
 assert.throws(()=>replayProposalDelta(current,deltas[1]));assert.throws(()=>PhysicalInventory.restore(current));
 assert.throws(()=>writeFrames(join(dir,'wrong'),'actual-pure-solvent-qa-v1','proposal-deltas',deltas));
 const bad=structuredClone(deltas[0]);bad.committedRevision=10;assert.throws(()=>replayProposalDelta(s,bad));
 const data=fs.readFileSync(path);fs.writeFileSync(path,data.subarray(0,data.length-1));assert.throws(()=>[...readFrames(path,root)],/incomplete/);
 fs.writeFileSync(path,data);assert.throws(()=>[...readFrames(path,{...root,root:'0'.repeat(64)})],/integrity/);
 console.log('GAIA_COMPOSITE_PROSPECTIVE_HISTORY '+JSON.stringify({root,mid:fingerprint(mid),end:fingerprint(current),created:deltas.flatMap(d=>d.createdIds),retired:deltas.flatMap(d=>d.retiredIds)}));
}));
function make(){
 const hub=createWorld(42).hub;
 const w=createWorld(42,{agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:0,thirst:0,fatigue:0,condition:1}},tickDurationSeconds:3600,eventCapacity:8192,perceptionRange:4,
  drinking:{sources:[{x:hub.x,y:hub.y,massKg:.5,temperatureC:20}],doseKg:.25,bodyCapacityKg:.5,thirstReliefPerKg:1},
  feeding:{sources:[{x:hub.x,y:hub.y,materialId:F.materialId,foodProfileId:F.id,massKg:.25,temperatureC:25}],biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:.5,hungerReliefPerKg:1},
  waterTurnover:{lossMilligramsPerHour:62500},digestiveSolvent:{version:1,digestiveCapacityNg:250000000000,absorbedCapacityNg:250000000000,totalWaterCapacityNg:500000000000,rateNgPerHour:62500000000,solventToFoodPermille:1000,maxTargetNg:250000000000,bodyReserveQuanta:64,maxSelections:64,fineTransport:false}});
 for(const a of [...w.agents].sort((a,b)=>a.id-b.id).slice(0,2)){
  Object.assign(a,{x:w.hub.x,y:w.hub.y,energy:100,resting:false});
  assert.equal(executeAgentAction(w,a,{kind:'drink',targetId:w.waterSources[0].id,sequence:1}).drinking?.massKg,.25);
  assert.equal(executeAgentAction(w,a,{kind:'feed',targetId:w.foodSources[0].id,foodProfileId:F.id,sequence:1}).feeding?.massKg,.125);
 }return w;
}
test('actual pure solvent QA records roundtrip and replay; postcommit event failure remains forensic',()=>temporary(dir=>{
 for(const failure of [null,'event']){
  const w=make(),a=auditWorldSolvent(w,failure?1:2,{failure});
  assert.ok(a.report.positive>0);
  const records={transactions:a.txs,calls:a.calls,events:a.events,maintenance:a.maintenance},roots={};
  let replay=a.initial.inventory;
  for(const [k,rows] of Object.entries(records)){
   const path=join(dir,(failure??'ready')+'-'+k),root=writeFrames(path,'actual-pure-solvent-qa-v1',k,rows);roots[k]=root;
   let i=0;for(const row of readFrames(path,root)){assert.deepEqual(row,rows[i++]);if(k==='transactions')replay=replayJournal(replay,[row]);}
   assert.equal(i,rows.length);
  }
  assert.deepEqual(replay,a.final.inventory);
  const inv=PhysicalInventory.restore(replay),c=PhysicalConsumption.restore(inv,a.final.consumption);
  assert.deepEqual(inv.snapshot(),a.final.inventory);assert.deepEqual(c.snapshot(),a.final.consumption);
  const positives=a.calls.filter(x=>x.kind==='provisionDigestiveSolvent'&&!x.failed&&x.receipt.massNg>0);
  assert.equal(a.events.filter(e=>e.kind==='biology.solvent_provisioned').length,positives.length-Number(!!failure));
  assert.equal(w.enhancedTick.phase,failure?'failed':'ready');
  console.log('GAIA_ACTUAL_SOLVENT_HISTORY '+JSON.stringify({failure,roots,checkpointHash:fingerprint({inventory:replay,consumption:c.snapshot(),phase:w.enhancedTick.phase,completedTick:w.enhancedTick.completedTick}),revision:replay.revision,cursor:replay.nextSampleId,positive:positives.length}));
 }
}));
