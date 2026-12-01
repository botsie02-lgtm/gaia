import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectNutritionBoundary,auditFeedingBoundary} from '../.sim-test/diagnostics/nutrition-audit.js';
import {inspectConsumptionBoundary,captureConsumption} from '../.sim-test/diagnostics/consumption-audit.js';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption} from '../.sim-test/biology/consumption/index.js';
import {FOOD,WATER,WASTE,PROFILE,BIO,H,sugar,water,wood,body,nutrition,options,turnover,setup,capture,feedRequest,feed,drink,loss,time,finite,mixed,discoveryMatrix,measureDiscovery} from '../scripts/benchmark-nutrition.mjs';
test('independent finite sucrose demonstration reproduces exact physical transfers and paired snapshots',()=>{
 const a=finite(),b=finite();assert.deepEqual(a,b);
 assert.deepEqual(a.rows.map(r=>r.massKg),[.1875,0,.125,.0625,0]);
 assert.deepEqual(a.rows.map(r=>r.sourceKg),[.1875,.1875,.0625,0,0]);
 assert.equal(a.final.digestiveKg,.375);assert.equal(a.final.totalMassKg,2.875);
 assert.equal(a.final.grossReferenceJ,6183750);assert.equal(a.final.dietaryReferenceJ,6000000);
 assert.equal(a.rows.reduce((n,r)=>n+r.metabolicJ,0),0);
 const {state,...r}=a;console.log('GAIA_NUTRITION_AUDIT '+JSON.stringify({label:'finite',...r}));
});
test('stale contention, duplicate and exhausted source are unchanged; ineligible body cannot feed',()=>{
 const s=setup([sugar(.125),water(.5)],[body(2),body(3),body(4)],options([nutrition(2),nutrition(3)]));
 const stale=feedRequest(s,{agentId:3});feed(s);
 feed(s,stale,/Stale/);feed(s,{agentId:3},/Insufficient food/);feed(s,{},/sequence/);feed(s,{agentId:4},/Nutrition not registered/);
 feed(s,{agentId:3,foodProfileId:'wood'},/Unknown food/);feed(s,{agentId:3,sourceOwnerId:WATER},/Unregistered food source/);
 assert.equal(s.consumption.getNutrition(3).lastFeedingSequence,0);assert.equal(s.consumption.getBody(3).physiology.hunger,.75);
 assert.equal(s.consumption.getNutrition(2).lastFeedingSequence,1);
 console.log('GAIA_NUTRITION_CONTEST '+JSON.stringify({winner:2,loser:3,retainedKg:s.consumption.digestiveMassKg(2),loserKg:s.consumption.digestiveMassKg(3),revision:s.inventory.revision}));
});
test('mixed authority separate sequences, fractional carry, duplicate intervals and paired continuation',()=>{
 const a=mixed(),b=mixed();assert.deepEqual(a,b);
 assert.equal(a.final.digestiveKg,.25);assert.equal(a.final.wasteKg,.5);assert.equal(a.final.bodyKg,0);
 assert.equal(a.state.consumption.bodies[0].lastSequence,2);assert.equal(a.state.consumption.nutrition.individuals[0].lastFeedingSequence,2);
 const {state,...r}=a;console.log('GAIA_NUTRITION_AUDIT '+JSON.stringify({label:'mixed',...r}));
});
test('capacity, dual source registration, zero actual relief and no digestive disappearance with time',()=>{
 const s=setup([sugar(.5,WATER),water(.5),{...wood,ownerId:WATER},sugar(.125,'digestive-food:2')],[body()],options([nutrition(2,.375,16)],[{sourceOwnerId:WATER,foodProfileId:PROFILE}]));
 const r=feed(s,{sourceOwnerId:WATER}).receipt;assert.equal(r.mappedRelief,1);assert.equal(r.hungerRelief,.75);
 const z=feed(s,{sourceOwnerId:WATER,sequence:2}).receipt;assert.equal(z.hungerRelief,0);
 feed(s,{sourceOwnerId:WATER,sequence:3},/capacity/);drink(s);time(s);
 assert.equal(s.consumption.digestiveMassKg(2),.375);
 const v=inspectNutritionBoundary(capture(s),s.registry);assert.equal(v.foodSourceKg,.25);assert.equal(v.potableKg,.25);
 const zero=setup(undefined,undefined,options([nutrition(2,.5,0)]));assert.equal(feed(zero).receipt.hungerRelief,0);
});
test('real allocator exhaustion rollback and invalid profile, phase, source and grid',()=>{
 const s=setup([sugar(.0625),sugar(.25)],[body()],options(),undefined,Number.MAX_SAFE_INTEGER);
 feed(s,{},/Invalid inventory integer/);assert.equal(s.inventory.get(1).ownerId,FOOD);assert.equal(s.inventory.revision,0);
 feed(s,{massKg:.0625});assert.equal(s.inventory.get(1).ownerId,'digestive-food:2');
 for(const massKg of [0,-1,.1,NaN,Infinity])feed(s,{sequence:2,massKg},/mass|grid/i);
 feed(s,{sequence:2,sourceOwnerId:'digestive-food:2'},/Invalid source/);
 assert.throws(()=>setup([],undefined,options([{...nutrition(),biologicalProfileId:'wrong'}])),/biological/);
 assert.throws(()=>setup([{...sugar(.125),phase:'liquid'}]),/phase/);
});
test('expanded catalog, unrelated compartments and negative audit controls preserve legacy scope',()=>{
 const s=setup([sugar(.5),water(.5),wood,{ownerId:'structure:9',materialId:'ash',phase:'solid',massKg:1,temperatureC:25},
 {ownerId:'structure:9',materialId:'charcoal',phase:'solid',massKg:1,temperatureC:25},{ownerId:'structure:9',materialId:'stone',phase:'solid',massKg:1,temperatureC:25},
 sugar(.125,'structure:9'),water(.125,'structure:9')]);
 const before=capture(s),q=feedRequest(s),r=feed(s).receipt,after=capture(s);
 assert.equal(inspectNutritionBoundary(after,s.registry).unrelatedSucroseKg,.125);
 assert.equal(inspectNutritionBoundary(after,s.registry).unrelatedWaterKg,.125);
 assert.throws(()=>inspectConsumptionBoundary(captureConsumption(s.inventory,s.consumption),{owners:s.registry.owners.map(o=>({ownerId:o.ownerId,role:o.roles.includes('potable-source')?'source':o.roles.includes('body-water')?'body-water':'other'}))}),/invalid sample/);
 for(const tamper of [{metabolicEnergyCreditedJ:1},{referenceFoodEnergyJ:r.referenceFoodEnergyJ+r.ingestedGrossCombustionEnergyJ},{hungerRelief:0},{biologicalProfileId:'wrong'}])
  assert.throws(()=>auditFeedingBoundary(before,after,s.registry,q,{...r,...tamper}),/receipt/);
 assert.throws(()=>auditFeedingBoundary(before,after,s.registry,q,null),/rejected/);
 const wrong=structuredClone(after);wrong.inventory.samples.at(-1).temperatureC+=1;
 assert.throws(()=>auditFeedingBoundary(before,wrong,s.registry,q,r),/energy|lifecycle/);
 assert.throws(()=>inspectNutritionBoundary(after,{owners:s.registry.owners.filter(o=>o.ownerId!=='digestive-food:2')}),/registry/);
 const corrupt=structuredClone(after);corrupt.consumption.bodies[0].lastSequence=1;
 assert.throws(()=>auditFeedingBoundary(before,corrupt,s.registry,q,r),/sequence|cursor/);
});
test('merged discovery 200-tick eight-mode baseline uses existing independent survival audit',()=>{
 for(const [label,c] of discoveryMatrix()){
  const r=measureDiscovery(label,c);assert.equal(r.initial.totalMassKg,r.final.totalMassKg);
  assert.equal(r.initial.massByMaterialKg.water,r.final.potableWaterKg+r.final.bodyWaterKg+r.final.wasteWaterKg);
 }
});

test('cross-kind stale revisions reject without consuming either cursor; same sequence may retry',()=>{
 const s=setup(undefined,undefined,undefined,turnover);
 const staleDrink={expectedInventoryRevision:s.inventory.revision};
 feed(s);
 drink(s,staleDrink,/Stale/);
 assert.equal(s.consumption.getBody(2).lastSequence,0);
 drink(s);
 const staleFood=feedRequest(s,{sequence:2});
 loss(s,0,H);
 feed(s,staleFood,/Stale/);
 assert.equal(s.consumption.getNutrition(2).lastFeedingSequence,1);
 feed(s,{sequence:2});
 assert.equal(s.consumption.getBody(2).lastSequence,1);
 assert.equal(s.consumption.getNutrition(2).lastFeedingSequence,2);
 assert.equal(s.inventory.revision,4);
 assert.equal(s.consumption.digestiveMassKg(2),.25);
});
