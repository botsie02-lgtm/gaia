import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {MAX} from '../scripts/qa/unified-transaction-reference.mjs';
import {decodeScope,auditNestedFormation,thermalMassBoundary} from '../scripts/qa/reconciled-unified-reference.mjs';
import {projectedReserve,verifyHeadroom,verifyActualRequestTrace} from '../scripts/qa/iccc-boundary-reference.mjs';
import {syntheticOriginal,backupOriginal,verifyBackup} from '../scripts/qa/holdout-custody.mjs';
const ref={schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'};
const pure=(sampleId,ownerId,materialId,massKg,temperatureC=25)=>({sampleId,ownerId,materialId,massKg,temperatureC,phase:materialId==='sucrose'?'solid':'liquid'});
const policy={individualId:1,donorOwnerId:'prospective-heat:qa',compositeCapacityNg:375e9,combinedDigestiveCapacityNg:375e9,
 crystallineFoodCapacityNg:125e9,pureDigestiveCapacityNg:250e9,pureAbsorbedCapacityNg:250e9,bodyWaterCapacityNg:500e9,totalWaterCapacityNg:500e9,minimumFreeSolventNg:0,minimumBodyWaterNg:250e9};
const product=(id,solvent,revision)=>({schemaVersion:1,kind:'prospective-unified-digestive-composite',sampleId:id,ownerId:'metabolism-digestive-lumen:1',propertyModel:'binary-sucrose-water-v1',
 composition:{version:1,kind:'aqueous-carbohydrate-composition-proposal',phase:'liquid-solution',reference:ref,temperatureMilliC:25000,pressurePa:100000,componentsNg:{'water-liquid':125e9,'sucrose-aqueous':31.25e9,'glucose-aqueous':0,'fructose-aqueous':0}},
 lineage:{crystalId:1,solventId:solvent,donorId:3,formedAtRevision:revision}});
const scope=(samples,revision=7,nextSampleId=10)=>({schemaVersion:2,kind:'prospective-unified-digestive-scope',lifecycleId:'qa-fabricated-nested',revision,nextSampleId,policy,samples});
const request=(s,solventId)=>({kind:'propose-digestive-binary-formation',lifecycleId:s.lifecycleId,expectedRevision:s.revision,expectedNextSampleId:s.nextSampleId,
 individualId:1,reference:ref,propertyModel:'binary-sucrose-water-v1',crystalId:1,solventId,donorId:3,selectedCrystalNg:31.25e9});
function fixtures(donor=.25){
 const a=scope([pure(1,'digestive-food:1','sucrose',.125),pure(2,'metabolism-digestive-solvent:1','water',.125),
  pure(3,'prospective-heat:qa','water',donor,30),pure(4,'body-water:1','water',.25),pure(5,'metabolism-digestive-solvent:1','water',.125)]);
 const t1=donor===.25?29.454622469126924:29.87605056116521,t2=donor===.25?28.90924493825385:29.752101122330423;
 const b=scope([{...a.samples[0],massKg:.09375},{...a.samples[2],temperatureC:t1},a.samples[3],a.samples[4],product(10,2,8)],8,11);
 const c=scope([{...a.samples[0],massKg:.0625},{...a.samples[2],temperatureC:t2},a.samples[3],b.samples[4],product(11,5,9)],9,12);
 return [a,b,c];
}
test('QA S014 final nested lumen repeated same-donor reference and canonical mass boundary',()=>{
 for(const donor of [.25,1.1]){
  const [a,b,c]=fixtures(donor),first=auditNestedFormation(a,b,request(a,2)),second=auditNestedFormation(b,c,request(b,5));
  assert.equal(first.before.retainedWater,500000000000n);
  assert.equal(second.after.bound,250000000000n);assert.equal(second.after.dissolved,62500000000n);
  assert.equal(second.after.combinedDigestive,375000000000n);assert.equal(second.headroomAfter.drink,0n);assert.equal(second.headroomAfter.feed,0n);
  assert.deepEqual(second.after.atoms,first.before.atoms);assert.deepEqual(b.samples.at(-1),c.samples.at(-2));
  console.log('GAIA_QA_S014_RECONCILED_ENDPOINT',JSON.stringify({fabricated:true,donorKg:donor,t1:b.samples[1].temperatureC,t2:c.samples[1].temperatureC,loss1:first.actualLossJ,loss2:second.actualLossJ,residual1:first.residualJ,residual2:second.residualJ}));
 }
 assert.equal(thermalMassBoundary(125e9,125e9,Number(MAX-250000000000n)),MAX);
 assert.throws(()=>thermalMassBoundary(125e9,125e9,Number(MAX-250000000000n+1n)),/full participant mass bound/);
});
test('QA S014 nested component/owner/lineage and post-formation capacity tamper rejection',()=>{
 const [a,b,c]=fixtures(),q=request(b,5);
 for(const mutate of [
  x=>x.samples.at(-1).ownerId='metabolism-digestive-solution:1',
  x=>x.samples.at(-1).composition.componentsNg['water-liquid']--,
  x=>x.samples.at(-1).composition.componentsNg['glucose-aqueous']=1,
  x=>x.samples.at(-1).lineage.solventId=2,
  x=>x.samples.at(-1).massKg=.15625,
  x=>x.samples[1].temperatureC=Math.round(x.samples[1].temperatureC*1000)/1000,
  x=>x.policy.totalWaterCapacityNg=499999999999,
  x=>x.policy.compositeCapacityNg=312499999999,
  x=>x.samples.push({...a.samples[1]})
 ]){const bad=structuredClone(c);mutate(bad);assert.throws(()=>auditNestedFormation(b,bad,q));}
 assert.equal(decodeScope(c).balances.retainedWater,500000000000n);
 for(const patch of [{totalWaterCapacityNg:499999999999},{bodyWaterCapacityNg:125e9},{combinedDigestiveCapacityNg:250e9},{compositeCapacityNg:312499999999}])assert.throws(()=>decodeScope({...c,policy:{...c.policy,...patch}}),/capacity|cap policy/);
});
test('QA S014 independent post-provisioning floor, raw urgency and fresh binding',()=>{
 const water={bodyNg:375000000000n,foodNg:125000000000n,digestiveNg:0n,digestiveCapNg:250000000000n,maxTargetNg:250000000000n,
  rateNgPerHour:500000000000n,minimumBodyNg:250000000000n,lossMgPerHour:62500n,durationMs:3600000n,carry:0n,reserveQuanta:0n,ratio:1000n};
 const r=projectedReserve(water);assert.deepEqual(r,{postTurnover:312500000000n,carry:0n,upper:125000000000n,lower:187500000000n,floor:250000000000n,waterVeto:true});
 const b={agentId:1,tick:5,revision:12,actionKey:'move:2:3',scope:'qa',durationMs:3600000,maxDurationMs:3600000,water,
  raw:{hunger:.1,thirst:.1,fatigue:.1,condition:1},thresholds:{hunger:.8,thirst:.8,fatigue:.8},urgencyCeiling:.55,conditionFloor:.5,
  optionalExplore:true,normalActionFeasible:true,normalEnergyBudgetSufficient:true,survivalCommitment:false,survivalOpportunity:false,mandatoryRest:false,deliveryPending:false};
 const report={agentId:1,tick:5,revision:12,actionKey:b.actionKey,observed:b.raw,projected:{...b.raw},projectedBodyNg:r.postTurnover,projectedProvisioningUpperNg:r.upper,projectedPostProvisioningBodyLowerNg:r.lower,
  executable:false,eligibleForOptionalInvestigation:false,interruptInvestigation:true,metabolicEnergyCreditedJ:0,physiologicalRelief:0};
 verifyHeadroom(b,structuredClone(b),report);
 assert.throws(()=>verifyHeadroom(b,{...b,raw:{...b.raw,hunger:.2}},report),/stale/);
 assert.throws(()=>verifyHeadroom(b,{...b,actionKey:'move:4:5'},report),/stale/);
 assert.throws(()=>verifyHeadroom(b,b,{...report,eligibleForOptionalInvestigation:true}));
 const safe={...b,water:{...water,minimumBodyNg:125000000000n}};
 verifyHeadroom(safe,safe,{...report,eligibleForOptionalInvestigation:true,interruptInvestigation:false});
 const urgent={...safe,raw:{...safe.raw,hunger:.55}};
 verifyHeadroom(urgent,urgent,{...report,observed:urgent.raw,projected:urgent.raw});
 const carry=projectedReserve({...water,lossMgPerHour:1n,minimumBodyNg:0n});assert.ok(carry.carry>0n);assert.equal(carry.floor,976562500n);
 console.log('GAIA_QA_S014_POST_PROVISIONING_REFERENCE',JSON.stringify({fabricated:true,...r},(_,v)=>typeof v==='bigint'?String(v):v));
});
test('QA S014 actual-request trace fixture, unchanged selection and committed-prefix gates',()=>{
 const plan=(owner,selected,base,ordinal)=>({owner,scope:'A',tick:4,observationId:'o'+owner,requestId:'r'+owner,ordinal,selected,base,optional:true,headroom:true,protected:false,
  goal:'explore',pending:{kind:'move',targetId:null,sequence:null,search:false},recovery:{survey:null,returning:false,to:selected},discovery:{fact:1},observedDiscovery:{fact:1},
  finalState:{x:1},baselineState:{x:1}});
 const plans=[plan(1,'p','p',2),plan(2,'q','s',3)],observations=plans.map(p=>({owner:p.owner,scope:p.scope,tick:p.tick,id:p.observationId}));
 const dispatches=plans.map((p,i)=>({owner:p.owner,scope:p.scope,tick:p.tick,requestId:p.requestId,ordinal:4+i*2,request:p.selected,actual:p.selected,status:'committed',endpoint:p.selected}));
 const feedback=dispatches.map(d=>({owner:d.owner,requestId:d.requestId,ordinal:d.ordinal+1,actual:d.actual,status:d.status}));
 const t={ids:[1,2],plans,observations,dispatches,feedback,completed:true,failed:null};
 assert.deepEqual(verifyActualRequestTrace(t),{planned:2,dispatched:2,feedback:2,completed:true});
 for(const mutate of [x=>x.plans[0].finalState.x++,x=>x.plans[1].protected=true,x=>x.plans[1].recovery.survey='forged',x=>x.dispatches[1].request='s',x=>x.dispatches[1].endpoint='s',x=>x.plans[1].ordinal=9]){
  const bad=structuredClone(t);mutate(bad);assert.throws(()=>verifyActualRequestTrace(bad));
 }
 const error=new RangeError('intended production fixture error');
 const prefix={...t,completed:false,dispatches:dispatches.slice(0,1),feedback:[],failed:{reentryDenied:true,actualError:error,expectedError:error,observerAssertion:false}};
 verifyActualRequestTrace(prefix);
 assert.throws(()=>verifyActualRequestTrace({...prefix,failed:{...prefix.failed,actualError:new Error('observer')}}));
 // No actual dispatch or production failure happened in this fixture.
});
test('QA S014 offline custody synthetic round-trip and original commitment preservation',()=>{
 const master=Buffer.alloc(32,7),original=Buffer.alloc(32,8),founder=Buffer.alloc(32,9),m=syntheticOriginal(master,original);
 const b=backupOriginal(m,original,founder);assert.equal(verifyBackup(m,b,founder),true);
 assert.throws(()=>backupOriginal(m,founder,original));assert.throws(()=>backupOriginal(m,original,original));
 assert.throws(()=>backupOriginal({...m,manifestSha256:'0'.repeat(64)},original,founder));
 const bad=Buffer.from(b);bad[20]^=1;assert.throws(()=>verifyBackup(m,bad,founder));assert.throws(()=>verifyBackup(m,b,original));
 const committed=JSON.parse(readFileSync(new URL('../docs/qa/ICCC_S014_HOLDOUT_COMMITMENT.json',import.meta.url)));
 assert.equal(committed.manifestSha256,'3bd5aef311305444e59916417d752aff5b67e837368b0ce8a6cf98202140d696');
 assert.equal(committed.sealedMasterB64,'9j4ZWCB67QMRzL/GsE63WbcJJ7cwv1BOJEXFyXx5NGd42iaODh1myVhEuh0Otg+W+q5VG2Pm4jW29TPg');
 console.log('GAIA_QA_S014_CUSTODY_PROCEDURE',{syntheticRoundTrip:true,originalDigestPreserved:true,realCustodyVerified:false});
});
