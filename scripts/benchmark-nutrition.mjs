import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {PhysicalInventory} from '../.sim-test/inventory/index.js';
import {PhysicalConsumption} from '../.sim-test/biology/consumption/index.js';
import {createBiologicalState} from '../.sim-test/biology/index.js';
import {captureNutrition,inspectNutritionBoundary,auditFeedingBoundary,auditNutritionDrink,auditNutritionTurnover,auditNutritionTime} from '../.sim-test/diagnostics/nutrition-audit.js';
import {runSurvivalAudit} from '../.sim-test/diagnostics/survival-audit.js';
import {demo,shortScenarios,extendedScenarios} from './benchmark-drinking.mjs';
export const FOOD='deposit:5',WATER='hub:1',WASTE='waste-water:2',PROFILE='sucrose-crystal-v1',BIO='sucrose-digesting-omnivore-v1',H=3600000;
export const sugar=(massKg,ownerId=FOOD,temperatureC=25)=>({ownerId,materialId:'sucrose',phase:'solid',massKg,temperatureC});
export const water=(massKg,ownerId=WATER,temperatureC=20)=>({ownerId,materialId:'water',phase:'liquid',massKg,temperatureC});
export const wood={ownerId:'structure:9',materialId:'wood',phase:'solid',massKg:2,temperatureC:35};
export const body=(agentId=2)=>({agentId,config:{capacityKg:.5,thirstReliefPerKg:1},physiology:createBiologicalState({hunger:.75,thirst:.75,fatigue:.25,condition:.875})});
export const nutrition=(agentId=2,capacityKg=.5,hungerReliefPerKg=2)=>({agentId,capacityKg,hungerReliefPerKg,biologicalProfileId:BIO});
export const options=(individuals=[nutrition()],sources=[{sourceOwnerId:FOOD,foodProfileId:PROFILE}])=>({individuals,sources});
export const turnover={wasteOwners:[WASTE],individuals:[{agentId:2,wasteOwnerId:WASTE,lossMilligramsPerHour:250000}]};
export function setup(samples=[sugar(.5),water(.5),wood],bodies=[body()],opts=options(),loss,allocator){
 let inventory=PhysicalInventory.initialize(samples);
 if(allocator!==undefined)inventory=PhysicalInventory.restore({...inventory.snapshot(),nextSampleId:allocator});
 const consumption=PhysicalConsumption.initialize(inventory,[WATER],bodies,loss,opts);
 const roles=new Map();
 const add=(id,r)=>roles.set(id,[...(roles.get(id)??[]),r]);
 add(WATER,'potable-source');for(const s of opts?.sources??[])add(s.sourceOwnerId,'food-source');
 for(const b of bodies)add('body-water:'+b.agentId,'body-water');
 for(const d of opts?.individuals??[])add('digestive-food:'+d.agentId,'digestive-food');
 for(const w of loss?.wasteOwners??[])add(w,'waste-water');
 for(const s of samples)if(!roles.has(s.ownerId))add(s.ownerId,'other');
 const registry={owners:[...roles].map(([ownerId,roles])=>({ownerId,roles}))};
 return {inventory,consumption,registry};
}
export const capture=s=>captureNutrition(s.inventory,s.consumption,s.registry);
export function restore(s){
 const saved=JSON.parse(JSON.stringify(capture(s))),inventory=PhysicalInventory.restore(saved.inventory);
 return {inventory,consumption:PhysicalConsumption.restore(inventory,saved.consumption),registry:s.registry};
}
export const feedRequest=(s,q={})=>({kind:'feed',agentId:2,foodProfileId:PROFILE,sourceOwnerId:FOOD,sequence:1,massKg:.125,expectedInventoryRevision:s.inventory.revision,...q});
function call(s,q,method,audit,error){
 const before=capture(s);let receipt=null;
 if(error)assert.throws(()=>s.consumption[method](q),error);else receipt=s.consumption[method](q);
 const after=capture(s),result=audit(before,after,s.registry,q,receipt);
 return {receipt,result};
}
export const feed=(s,q={},error)=>call(s,feedRequest(s,q),'feed',auditFeedingBoundary,error);
export const drink=(s,q={},error)=>call(s,{kind:'drink',agentId:2,sourceOwnerId:WATER,materialId:'water',phase:'liquid',sequence:1,massKg:.25,expectedInventoryRevision:s.inventory.revision,...q},'drink',auditNutritionDrink,error);
export const loss=(s,startMs,endMs,q={},error)=>call(s,{agentId:2,startMs,endMs,expectedInventoryRevision:s.inventory.revision,...q},'advanceWaterTurnover',auditNutritionTurnover,error);
export function time(s,id=2,seconds=3600){
 const before=capture(s),act={kind:'idle',status:'succeeded'};s.consumption.advanceIndividual(id,seconds,act);
 return auditNutritionTime(before,capture(s),s.registry,id,seconds,act);
}
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
export function finite(){
 const s=setup([sugar(.125,FOOD,15),sugar(.25,FOOD,35),water(.5),wood],[body(2),body(3)],options([nutrition(2),nutrition(3)]));
 const initial=inspectNutritionBoundary(capture(s),s.registry),rows=[];
 let maxErrorJ=0;
 for(const [agentId,sequence,massKg,error] of [[2,1,.1875],[3,1,.25,/Insufficient food/],[3,1,.125],[2,2,.0625],[3,2,.0625,/Insufficient food/]]){
  const {receipt:r,result:v}=feed(s,{agentId,sequence,massKg},error);
  maxErrorJ=Math.max(maxErrorJ,Math.abs(v.energyErrorJ),Math.abs(v.after.sensibleEnergyJ-initial.sensibleEnergyJ));
  rows.push({agentId,sequence,status:v.status,massKg:r?.massKg??0,mappedRelief:r?.mappedRelief??0,hungerRelief:r?.hungerRelief??0,
   sourceKg:v.after.foodSourceKg,digestive2Kg:s.consumption.digestiveMassKg(2),digestive3Kg:s.consumption.digestiveMassKg(3),grossJ:r?.ingestedGrossCombustionEnergyJ??0,
   dietaryJ:r?.referenceFoodEnergyJ??0,metabolicJ:r?.metabolicEnergyCreditedJ??0,revision:v.after.revision,movements:r?.movements??[]});
 }
 const state=capture(s),final=inspectNutritionBoundary(state,s.registry);
 return {rows,initial,final,maxErrorJ,sha256:sha(state),state};
}
export function mixed(){
 const s=setup(undefined,undefined,undefined,turnover),initial=inspectNutritionBoundary(capture(s),s.registry),rows=[];
 const record=(kind,v)=>{const b=s.consumption.getBody(2),n=s.consumption.getNutrition(2),t=s.consumption.getWaterTurnover(2);
  rows.push({kind,revision:s.inventory.revision,feedSequence:n.lastFeedingSequence,drinkSequence:b.lastSequence,throughMs:t.throughMs,carry:t.carryNumerator,
   hunger:b.physiology.hunger,thirst:b.physiology.thirst,bodyKg:s.consumption.reservoirMassKg(2),digestiveKg:s.consumption.digestiveMassKg(2),wasteKg:s.consumption.wasteMassKg(WASTE),energyErrorJ:v.energyErrorJ});};
 record('feed',feed(s).result);record('drink',drink(s).result);record('loss-1s',loss(s,0,1000).result);
 const restored=restore(s);assert.deepEqual(capture(s),capture(restored));
 for(const x of [s,restored]){feed(x,{},/sequence/);drink(x,{},/sequence/);loss(x,0,1000,{},/interval/);}
 const next=x=>[loss(x,1000,H),time(x),feed(x,{sequence:2}),drink(x,{sequence:2}),loss(x,H,2*H)];
 const a=next(s),b=next(restored);assert.deepEqual(a,b);assert.deepEqual(capture(s),capture(restored));
 record('continued',a.at(-1).result);
 const state=capture(s),final=inspectNutritionBoundary(state,s.registry);
 return {initial,rows,final,sha256:sha(state),continuationReceipts:a.filter(x=>x.receipt).map(x=>x.receipt),state};
}
const rate={lossMilligramsPerHour:500000};
export const discoveryMatrix=(extended=false)=>{
 const scenarios=extended?extendedScenarios().filter(([l])=>l.includes('finite')):[shortScenarios().find(([l])=>l==='distant')];
 return scenarios.flatMap(([label,c])=>[false,true].flatMap(discovery=>[false,true].flatMap(adaptive=>[false,rate].map(waterTurnover=>[label,{...c,discovery,adaptive,waterTurnover}]))));
};
export function measureDiscovery(label,c){
 const start=performance.now(),r=runSurvivalAudit(c),v=r.report;
 const row={label,discovery:c.discovery,adaptive:c.adaptive,turnover:!!c.waterTurnover,seed:c.seed,ticks:c.ticks,
  unionSight:v.unionSight,individualSight:v.individualSight,observedTiles:v.observedTiles,repeatedTiles:v.repeatedTiles,moves:v.moves,
  discovered:v.discovered,drinkers:v.drinkers,drinks:v.drinks,relief:v.relief,rejectedDrinks:v.rejectedDrinks,firstDrink:v.firstDrink,
  delivered:v.delivered,lastDelivery:v.lastDelivery,fullCargoTicks:v.fullCargoTicks,maxFull:v.maxFull,meanCondition:v.meanCondition,zeroCondition:v.finalZeroCondition,
  retryBlockedTicks:v.retryBlockedTicks,initial:v.initial,final:v.final,maxEnergyErrorJ:v.maxEnergyErrorJ,maxStepEnergyErrorJ:v.maxStepEnergyErrorJ,
  firstAvailable:v.individuals.map(a=>a.firstAvailable),firstDrinks:v.individuals.map(a=>a.firstDrink),
  sha256:createHash('sha256').update(r.finalSnapshot).digest('hex')};
 console.log('GAIA_NUTRITION_DISCOVERY '+JSON.stringify(row));
 console.log('GAIA_NUTRITION_DISCOVERY_TIMING '+JSON.stringify({label,discovery:c.discovery,adaptive:c.adaptive,turnover:!!c.waterTurnover,elapsedMs:performance.now()-start}));
 return row;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const arg=process.argv[2];if(arg==='--discovery'||arg==='--extended')for(const [label,c] of discoveryMatrix(arg==='--extended'))measureDiscovery(label,c);
 else{for(const [label,fn] of [['finite',finite],['mixed',mixed]]){const {state,...r}=fn();console.log('GAIA_NUTRITION_AUDIT '+JSON.stringify({label,...r}));}}
}
