import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectUnifiedDigestiveScope,assessUnifiedFormation} from '../.sim-test/biology/metabolism/unified-digestive-contract.js';
import {assessInvestigationHeadroom,assessFreshInvestigationHeadroom} from '../.sim-test/biology/investigation-headroom.js';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption,SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {createBiologicalState,DEFAULT_BIOLOGY} from '../.sim-test/biology/index.js';

const H=3600000,Q=976562500;
const pure=(sampleId,ownerId,materialId,phase,massKg,temperatureC=25)=>({sampleId,ownerId,materialId,phase,massKg,temperatureC});
const food='digestive-food:7',water='metabolism-digestive-solvent:7',heat='prospective-heat:fixture';
const fixture=()=>({scope:{schemaVersion:1,kind:'prospective-digestive-inventory-scope',lifecycleId:'fixture:1',
 revision:9,nextSampleId:10,policy:{individualId:7,heatOwnerId:heat,compositeCapacityNg:2e12,
 combinedCapacityNg:3e12,minimumFreeSolventNg:125e9},
 samples:[pure(1,food,'sucrose','solid',.25),pure(2,water,'water','liquid',.5),
 pure(3,heat,'water','liquid',1,30),pure(4,water,'water','liquid',.5)]},
 retainedPureWater:[pure(5,'body-water:7','water','liquid',.25),pure(6,'metabolism-absorbed-nutrients:7','water','liquid',.125)],
 caps:{bodyNg:500e9,absorbedNg:500e9,freeNg:1e12,crystalNg:500e9,totalWaterNg:2e12}});
const req=(patch={})=>({lifecycleId:'fixture:1',expectedRevision:9,crystalId:1,solventId:2,heatId:3,dissolvedNg:128*Q,...patch});
const policy={individualId:7,biologicalProfileId:'sucrose-digesting-omnivore-v1',minimumBodyNg:125e9,maxCrystalNgPerHour:125e9};
const stage={startMs:0,endMs:H,formationThroughMs:0,provisioningThroughMs:H,turnoverThroughMs:H,pendingTurnoverCarry:false};
const copy=x=>JSON.parse(JSON.stringify(x));
test('unified hypothetical formation preserves exact water, food matter and combined capacity; external heat excluded',()=>{
 const s=fixture(),old=copy(s),p=assessUnifiedFormation(s,policy,stage,req());
 assert.deepEqual(s,old);assert.equal(p.executable,false);assert.equal(p.committedRevision,null);assert.equal(p.acceptedThroughMs,null);
 const {before:b,after:a}=p;
 assert.equal(b.totalWaterNg,1375e9);assert.equal(a.totalWaterNg,1375e9);
 assert.equal(a.retainedFoodNg,250e9);assert.equal(a.combinedNg,1250e9);
 assert.equal(a.crystalNg,125e9);assert.equal(a.freeNg,500e9);assert.equal(a.boundWaterNg,500e9);
 assert.equal(a.dissolvedNg,125e9);assert.equal(a.compositeNg,625e9);
 assert.equal(a.drinkHeadroomNg,b.drinkHeadroomNg);assert.equal(a.feedHeadroomNg-b.feedHeadroomNg,125e9);
 assert.equal(p.residualTransportUpperNg,375e9);assert.equal(p.metabolicEnergyCreditedJ,0);assert.equal(p.physiologicalRelief,0);
 assert.deepEqual(p,assessUnifiedFormation(copy(s),policy,stage,req()));
 console.log('GAIA_UNIFIED_DIGESTIVE_PROPOSAL '+JSON.stringify({before:b,after:a,residual:p.residualTransportUpperNg,executable:p.executable}));
});
test('occupied composite, combined capacity and aggregate water prevent bypass on subsequent formation',()=>{
 const s=fixture(),p=assessUnifiedFormation(s,policy,stage,req()),next={...s,scope:copy(p.proposal.after)};
 next.scope.policy.minimumFreeSolventNg=0;
 const q=req({expectedRevision:10,solventId:4}),st={...stage,startMs:H,endMs:2*H,formationThroughMs:H,provisioningThroughMs:2*H,turnoverThroughMs:2*H};
 const p2=assessUnifiedFormation(next,policy,st,q);
 assert.equal(p2.after.crystalNg,0);assert.equal(p2.after.compositeNg,1250e9);assert.equal(p2.after.totalWaterNg,1375e9);
 assert.equal(p2.residualTransportUpperNg,0);
 const full=copy(next);full.scope.policy.compositeCapacityNg=1e12;
 assert.throws(()=>assessUnifiedFormation(full,policy,st,q),/capacity/i);
 const wet=copy(next);wet.caps.totalWaterNg=1e12;
 assert.throws(()=>inspectUnifiedDigestiveScope(wet),/capacity/i);
 const tight=copy(next);tight.scope.policy.combinedCapacityNg=1250e9;tight.scope.policy.compositeCapacityNg=1250e9;
 assert.equal(inspectUnifiedDigestiveScope(tight).feedHeadroomNg,0);
 assert.equal(inspectUnifiedDigestiveScope(tight).provisionHeadroomNg,0);
});
test('reject duplicate, foreign, retired and off-grid supplemental holdings, without mutating input',()=>{
 for(const alter of [s=>s.retainedPureWater[0].sampleId=2,s=>s.retainedPureWater[0].ownerId='body-water:8',
  s=>s.retainedPureWater[0].massKg=.000001,s=>s.retainedPureWater[1].sampleId=5,
  s=>s.retainedPureWater[1].sampleId=10]){
  const s=fixture();alter(s);const before=copy(s);assert.throws(()=>inspectUnifiedDigestiveScope(s));assert.deepEqual(s,before);
 }
 const s=fixture(),p=assessUnifiedFormation(s,policy,stage,req());
 assert.throws(()=>inspectUnifiedDigestiveScope({...s,scope:p.proposal.after,retainedPureWater:[...s.retainedPureWater,pure(2,'body-water:7','water','liquid',.5)]}),/historically/);
});
test('biological eligibility requires contiguous completed stages, rate, body reserve, correct identity and Physics support',()=>{
 const s=fixture(),before=copy(s);
 for(const st of [{...stage,formationThroughMs:1},{...stage,provisioningThroughMs:0},{...stage,turnoverThroughMs:0},
  {...stage,turnoverThroughMs:null,pendingTurnoverCarry:true}])assert.throws(()=>assessUnifiedFormation(s,policy,st,req()),/stage/);
 assert.throws(()=>assessUnifiedFormation(s,{...policy,minimumBodyNg:251e9},stage,req()),/reserve/);
 assert.throws(()=>assessUnifiedFormation(s,{...policy,maxCrystalNgPerHour:0},stage,req()),/rate/);
 assert.throws(()=>assessUnifiedFormation(s,{...policy,individualId:8},stage,req()),/identity/);
 assert.throws(()=>assessUnifiedFormation(s,policy,stage,req({expectedRevision:8})),/Stale/);
 const cold=copy(s);cold.scope.samples[2].temperatureC=25;
 assert.throws(()=>assessUnifiedFormation(cold,policy,stage,req()),/heat/i);
 const concentrated=copy(s);concentrated.scope.samples[1].massKg=.125;
 assert.throws(()=>assessUnifiedFormation(concentrated,policy,stage,req()));
 assert.deepEqual(s,before);
});

const bodyOwner='body-water:7',solventOwner='metabolism-digestive-solvent:7';
function actual({body=.25,solvent=.125,crystal=0,loss=62500,state={},turnover=true}={}){
 const samples=[];
 if(crystal)samples.push({ownerId:'digestive-food:7',materialId:'sucrose',phase:'solid',massKg:crystal,temperatureC:25});
 if(body)samples.push({ownerId:bodyOwner,materialId:'water',phase:'liquid',massKg:body,temperatureC:25});
 if(solvent)samples.push({ownerId:solventOwner,materialId:'water',phase:'liquid',massKg:solvent,temperatureC:25});
 const i=PhysicalInventory.initialize(samples);
 const c=PhysicalConsumption.initialize(i,['hub:1'],[{agentId:7,config:{capacityKg:.5,thirstReliefPerKg:1},
  physiology:createBiologicalState({hunger:.1,thirst:.1,fatigue:.1,condition:.9,...state})}],
  turnover?{wasteOwners:['waste-water:7'],individuals:[{agentId:7,wasteOwnerId:'waste-water:7',lossMilligramsPerHour:loss}]}:undefined,
  {sources:[{sourceOwnerId:'deposit:5',foodProfileId:F.id}],individuals:[{agentId:7,biologicalProfileId:F.biologicalProfileId,capacityKg:.5,hungerReliefPerKg:2}]},
  [{agentId:7,digestiveCapacityNg:250e9,absorbedCapacityNg:250e9,totalWaterCapacityNg:500e9,rateNgPerHour:250e9}]);
 return {i,c};
}
const headroom={version:1,urgencyCeiling:.55,conditionFloor:.5,minimumBodyWaterNg:125e9,maxDurationMs:H};
const provisioningPolicy={version:1,agentId:7,solventToFoodPermille:1000,maxTargetNg:250e9,bodyReserveQuanta:64,maxSelections:64};
const boundary={agentId:7,tick:0,expectedRevision:0,startMs:0,durationMs:H,actionKey:'explore:fixture',provisioningPolicy,optionalExplore:true,
 survivalCommitment:false,survivalOpportunity:false,mandatoryRest:false,deliveryPending:false,
 normalActionFeasible:true,normalEnergyBudgetSufficient:true};
const assess=(s,b=boundary,p=headroom)=>assessInvestigationHeadroom(s.i,s.c,DEFAULT_BIOLOGY,p,b);
const save=s=>JSON.stringify({i:s.i.snapshot(),c:s.c.snapshot()});
test('positive actual headroom fixture is read-only and matches existing turnover on independent restored copy',()=>{
 const s=actual(),old=save(s),a=assess(s);
 assert.equal(a.eligibleForOptionalInvestigation,true);assert.equal(a.executable,false);assert.equal(a.interruptInvestigation,false);
 assert.equal(a.bodyNg,250e9);assert.equal(a.projectedBodyNg,1875e8);assert.equal(a.retainedWaterNg,375e9);
 assert.equal(a.metabolicEnergyCreditedJ,0);assert.equal(a.physiologicalRelief,0);assert.equal(save(s),old);
 const j=JSON.parse(old),i=PhysicalInventory.restore(j.i),c=PhysicalConsumption.restore(i,j.c);
 assert.deepEqual(assess({i,c}),a);
 const r=c.advanceWaterTurnover({agentId:7,startMs:0,endMs:H,expectedInventoryRevision:0});
 assert.equal(r.bodyMassKgAfter*1e12,a.projectedBodyNg);
 console.log('GAIA_ICCC_BIOLOGICAL_HEADROOM '+JSON.stringify(a));
});
test('all protected commitments and missing controller facts veto curiosity regardless of raw headroom',()=>{
 const s=actual(),old=save(s);
 for(const [field,value,reason] of [['optionalExplore',false,'not-optional-explore'],['survivalCommitment',true,'survival-commitment'],
 ['survivalOpportunity',true,'survival-opportunity'],['mandatoryRest',true,'mandatory-rest'],['deliveryPending',true,'delivery'],
 ['normalActionFeasible',false,'action-feasibility'],['normalEnergyBudgetSufficient',undefined,'normal-energy-budget']]){
  const a=assess(s,{...boundary,[field]:value});assert.ok(a.blockers.includes(reason));assert.equal(a.interruptInvestigation,true);
 }
 assert.equal(save(s),old);
});
test('immediate raw need veto and projected crossing, condition, body-only headroom and turnover forecast',()=>{
 for(const need of ['hunger','thirst','fatigue']){
  assert.ok(assess(actual({state:{[need]:.55}})).blockers.includes(need+'-priority'));
  assert.ok(assess(actual({state:{[need]:.54}})).blockers.includes(need+'-projected-priority'));
 }
 assert.ok(assess(actual({state:{condition:.5}})).blockers.includes('condition-floor'));
 assert.ok(assess(actual({body:.0625,solvent:.25})).blockers.includes('body-water-floor'));
 assert.ok(assess(actual({body:.125})).blockers.includes('projected-body-water-floor'));
 assert.ok(assess(actual({turnover:false})).blockers.includes('unavailable-turnover-registration'));
});
test('revision, pairing, duration and boundary validation; no relief after interruption',()=>{
 const s=actual(),old=save(s);
 assert.throws(()=>assess(s,{...boundary,expectedRevision:1}),/Stale/);
 assert.throws(()=>assess({i:actual().i,c:s.c}),/Mismatched/);
 assert.ok(assess(s,{...boundary,startMs:H}).blockers.includes('incomplete-physical-boundary'));
 assert.ok(assess(s,{...boundary,durationMs:H+1}).blockers.includes('duration-budget'));
 assert.throws(()=>assess(s,boundary,{...headroom,urgencyCeiling:.56}),/policy/);
 assert.equal(save(s),old);
});

import {scheduleDigestiveSolventInterval} from '../.sim-test/biology/metabolism/solvent-scheduling.js';
test('post-turnover headroom alone is insufficient: conservative provisioning projection matches actual scheduler on detached copy',()=>{
 const s=actual({crystal:.25,solvent:.0625}),old=save(s),a=assess(s);
 assert.equal(a.projectedBodyNg,1875e8);
 assert.equal(a.projectedProvisioningUpperNg,125e9);
 assert.equal(a.projectedPostProvisioningBodyLowerNg,625e8);
 assert.ok(a.blockers.includes('projected-post-provisioning-body-floor'));
 assert.equal(a.eligibleForOptionalInvestigation,false);
 assert.equal(save(s),old);
 const j=JSON.parse(old),i=PhysicalInventory.restore(j.i),c=PhysicalConsumption.restore(i,j.c);
 c.advanceWaterTurnover({agentId:7,startMs:0,endMs:H,expectedInventoryRevision:i.revision});
 const scheduled=scheduleDigestiveSolventInterval(i,c,provisioningPolicy,{startMs:0,endMs:H,expectedInventoryRevision:i.revision});
 assert.equal(scheduled.proposal.plannedNg,a.projectedProvisioningUpperNg);
 assert.equal(c.retainedWaterBalances(7).bodyNg,a.projectedPostProvisioningBodyLowerNg);
 assert.equal(c.retainedWaterBalances(7).totalNg,250e9);
 console.log('GAIA_ICCC_POST_PROVISIONING '+JSON.stringify({projected:a,actualBodyNg:c.retainedWaterBalances(7).bodyNg,actualProvisionedNg:scheduled.proposal.plannedNg}));
});
test('fresh own-authority selection reader binds individual, tick, exact action, policy, configuration and feasibility',()=>{
 const s=actual(),old=save(s),identity={agentId:7,tick:0,actionKey:boundary.actionKey};
 const current={boundary,config:DEFAULT_BIOLOGY,policy:headroom};
 const fresh=(read=()=>current,expected=identity)=>assessFreshInvestigationHeadroom(s.i,s.c,expected,read);
 assert.equal(fresh().eligibleForOptionalInvestigation,true);
 assert.throws(()=>fresh(()=>current,{...identity,tick:1}),/Stale/);
 assert.throws(()=>fresh(()=>current,{...identity,agentId:8}),/Stale/);
 assert.throws(()=>fresh(()=>current,{...identity,actionKey:'other'}),/Stale/);
 for(const changed of [{...current,boundary:{...boundary,normalActionFeasible:false}},
  {...current,boundary:{...boundary,provisioningPolicy:{...provisioningPolicy,bodyReserveQuanta:65}}},
  {...current,policy:{...headroom,conditionFloor:.6}},
  {...current,config:{...DEFAULT_BIOLOGY,hungerPerHour:.05}}]){
  let count=0;assert.throws(()=>fresh(()=>++count===1?current:changed),/changed/);
 }
 assert.equal(save(s),old);
});
test('raw biological score veto is independent of weighted motivational ranking',()=>{
 const s=actual({state:{hunger:.55,thirst:0,fatigue:0}}),
  rules={...DEFAULT_BIOLOGY,hunger:{...DEFAULT_BIOLOGY.hunger,urgencyWeight:0}};
 const a=assessInvestigationHeadroom(s.i,s.c,rules,headroom,boundary);
 assert.ok(a.blockers.includes('hunger-priority'));
 assert.equal(a.weightedMotivations.find(x=>x.kind==='feed')?.urgency??0,0);
 assert.equal(a.eligibleForOptionalInvestigation,false);
});

test('fresh reader rejects same-inventory-revision physiology or no-op cursor changes',()=>{
 const identity={agentId:7,tick:0,actionKey:boundary.actionKey},current={boundary,config:DEFAULT_BIOLOGY,policy:headroom};
 for(const change of [s=>s.c.advanceIndividual(7,1,{kind:'idle',status:'succeeded'},DEFAULT_BIOLOGY),
  s=>s.c.provisionDigestiveSolvent({kind:'provision-digestive-solvent',agentId:7,startMs:0,endMs:H,expectedInventoryRevision:0,selections:[]})]){
  const s=actual();let count=0;
  assert.throws(()=>assessFreshInvestigationHeadroom(s.i,s.c,identity,()=>{
    if(++count===2)change(s);return current;
  }),/changed/);
  assert.equal(s.i.revision,0);
 }
});
