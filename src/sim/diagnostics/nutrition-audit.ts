/** Independent six-material ingestion/retention audit. No production transfer planner.
 * Scope: current sucrose profile, split-only transactions, no chemical transformation. */
import type {PhysicalInventory,PersistentSample} from '../inventory/index.js';
import type {PhysicalConsumption,FeedingRequest,FeedingReceipt,DrinkingRequest,DrinkingReceipt,WaterTurnoverRequest,WaterTurnoverReceipt} from '../biology/consumption/index.js';
import type {ConsumptionBoundary} from './consumption-audit.js';
import {MATERIALS} from '../materials/index.js';
import {advanceBiology} from '../biology/index.js';
import type {ActivityOutcome,BiologyConfig} from '../biology/index.js';

export type NutritionOwnerRole='potable-source'|'food-source'|'body-water'|'digestive-food'|'waste-water'|'other';
export interface NutritionOwnerRegistry {readonly owners:readonly {readonly ownerId:string;readonly roles:readonly NutritionOwnerRole[]}[]}
const profile='sucrose-crystal-v1',biological='sucrose-digesting-omnivore-v1';
const cp={wood:1700,stone:790,water:4182,charcoal:1000,ash:800,sucrose:1240} as const;
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok:unknown,m:string):asserts ok {if(!ok)throw Error('Nutrition audit: '+m);}
const safe=(n:number,min=0)=>Number.isSafeInteger(n)&&n>=min;
function units(kg:number){check(safe(kg*1024),'unsafe mass grid');return BigInt(kg*1024);}
function sum(a:readonly number[]){let n=0,c=0;for(const x of a){const y=x-c,t=n+y;c=(t-n)-y;n=t;}check(Number.isFinite(n),'nonfinite sum');return n;}
const sorted=(a:readonly string[])=>[...a].sort();
const canonical=(s:string,re:RegExp)=>{const m=re.exec(s);return !!m&&safe(Number(m[1]),1)&&String(Number(m[1]))===m[1];};
const resource=/^(?:deposit|agent|hub|structure):([1-9][0-9]*)$/;
const ownerMass=(s:readonly PersistentSample[],owner:string,material:'water'|'sucrose')=>s.filter(x=>x.ownerId===owner&&x.materialId===material).reduce((n,x)=>n+units(x.massKg),0n);
const kg=(n:bigint)=>{check(n<=BigInt(Number.MAX_SAFE_INTEGER),'aggregate outside safe grid');return Number(n)/1024;};
const rate=(v:number,cap:number)=>Number.isFinite(v)&&v>=0&&Number.isFinite(v*cap);
function orderIds(a:readonly {agentId:number}[]){return a.every((x,i)=>safe(x.agentId,1)&&(!i||x.agentId>a[i-1]!.agentId));}
export function inspectNutritionBoundary(state:ConsumptionBoundary,registry:NutritionOwnerRegistry){
 const {inventory:i,consumption:c}=state,n=c.nutrition,t=c.waterTurnover;
 check(c.solventProvisioning===undefined,'unsupported solvent provisioning boundary');
 check(eq(sorted(Object.keys(MATERIALS)),sorted([...Object.keys(cp),'graphite','oxygen','carbon-dioxide']))&&Object.entries(cp).every(([id,v])=>MATERIALS[id as keyof typeof cp].specificHeatJPerKgK===v),'unsupported catalog revision');
 // Additive chemistry catalog entries are not part of the six-material audit.
 check(i.referenceChemistry===undefined,'unsupported reference chemistry boundary');
 check(i.version===1&&c.version===1&&safe(i.revision)&&safe(i.nextSampleId,1)&&i.revision===c.inventoryRevision,'revision/cursor');
 const roles=new Map<string,readonly NutritionOwnerRole[]>();
 for(const o of registry.owners){
  const rs=o.roles;
  check(typeof o.ownerId==='string'&&o.ownerId.trim()===o.ownerId&&o.ownerId.length>0&&!roles.has(o.ownerId)&&rs.length>0&&new Set(rs).size===rs.length&&
   rs.every(r=>['potable-source','food-source','body-water','digestive-food','waste-water','other'].includes(r)),'invalid owner registry');
  check(rs.length===1||(rs.length===2&&rs.includes('potable-source')&&rs.includes('food-source')),'incompatible owner roles');
  if(rs.includes('potable-source')||rs.includes('food-source'))check(canonical(o.ownerId,resource),'invalid source namespace');
  for(const kind of ['body-water','digestive-food','waste-water'] as const)
   if(o.ownerId.startsWith(kind+':')||rs.includes(kind))check(rs.includes(kind)&&canonical(o.ownerId,new RegExp('^'+kind+':([1-9][0-9]*)$')),'compartment namespace');
  roles.set(o.ownerId,rs);
 }
 const byRole=(r:NutritionOwnerRole)=>sorted([...roles].filter(([,rs])=>rs.includes(r)).map(([id])=>id));
 check(eq(byRole('potable-source'),c.sourceOwners)&&eq(byRole('food-source'),n?.sources.map(s=>s.sourceOwnerId)??[])&&
   eq(byRole('body-water'),sorted(c.bodies.map(b=>b.reservoirOwnerId)))&&eq(byRole('digestive-food'),sorted(n?.individuals.map(b=>b.digestiveOwnerId)??[]))&&
   eq(byRole('waste-water'),t?.wasteOwners??[]),'authority registry mismatch');
 check(orderIds(c.bodies)&&(!n||n.version===1&&orderIds(n.individuals))&&(!t||orderIds(t.individuals)),'individual registry order');
 let last=0;
 for(const s of i.samples){
  check(safe(s.sampleId,1)&&s.sampleId>last&&s.sampleId<i.nextSampleId,'sample identity/order');
  last=s.sampleId;
  const rs=roles.get(s.ownerId);
  check(rs&&Object.hasOwn(cp,s.materialId)&&s.phase===(s.materialId==='water'?'liquid':'solid')&&Number.isFinite(s.massKg)&&s.massKg>0&&Number.isFinite(s.temperatureC)&&s.temperatureC>=-273.15,'invalid sample/owner');
  if(rs.includes('body-water')||rs.includes('waste-water'))check(s.materialId==='water','incompatible water compartment');
  if(rs.includes('digestive-food'))check(s.materialId==='sucrose','incompatible digestive compartment');
  if(rs.includes('body-water')||rs.includes('waste-water')||rs.includes('digestive-food')||
    rs.includes('food-source')&&s.materialId==='sucrose'||rs.includes('potable-source')&&s.materialId==='water')units(s.massKg);
 }
 let sequences=0n;
 for(const b of c.bodies){
  check(b.reservoirOwnerId==='body-water:'+b.agentId&&safe(b.lastSequence)&&rate(b.config.thirstReliefPerKg,b.config.capacityKg)&&
   ownerMass(i.samples,b.reservoirOwnerId,'water')<=units(b.config.capacityKg),'body registration/capacity');
  check(b.physiology.version===1&&[b.physiology.hunger,b.physiology.thirst,b.physiology.fatigue,b.physiology.condition].every(x=>Number.isFinite(x)&&x>=0&&x<=1),'invalid physiology');
  sequences+=BigInt(b.lastSequence);
 }
 for(const s of n?.sources??[])check(s.foodProfileId===profile,'unknown registered food profile');
 for(const d of n?.individuals??[]){
  check(c.bodies.some(b=>b.agentId===d.agentId)&&d.digestiveOwnerId==='digestive-food:'+d.agentId&&d.biologicalProfileId===biological&&safe(d.lastFeedingSequence)&&
   rate(d.hungerReliefPerKg,d.capacityKg)&&ownerMass(i.samples,d.digestiveOwnerId,'sucrose')<=units(d.capacityKg),'nutrition eligibility/capacity');
  sequences+=BigInt(d.lastFeedingSequence);
 }
 check(sequences<=BigInt(i.revision),'joint sequence exceeds revision');
 for(const w of t?.wasteOwners??[])kg(ownerMass(i.samples,w,'water'));
 for(const x of t?.individuals??[]){
  const b=c.bodies.find(b=>b.agentId===x.agentId);
  check(b&&t!.wasteOwners.includes(x.wasteOwnerId)&&safe(x.lossMilligramsPerHour)&&safe(x.throughMs)&&safe(x.carryNumerator)&&x.carryNumerator<3600000000000,'turnover registration');
  if(!x.throughMs||!x.lossMilligramsPerHour||ownerMass(i.samples,b.reservoirOwnerId,'water')===0n)check(x.carryNumerator===0,'unbacked carry');
 }
 const massByMaterialKg=Object.fromEntries(Object.keys(cp).map(m=>[m,sum(i.samples.filter(s=>s.materialId===m).map(s=>s.massKg))])) as Record<keyof typeof cp,number>;
 const partition=(m:'sucrose'|'water',r:NutritionOwnerRole)=>sum(i.samples.filter(s=>s.materialId===m&&roles.get(s.ownerId)!.includes(r)).map(s=>s.massKg));
 const foodSourceKg=partition('sucrose','food-source'),digestiveKg=partition('sucrose','digestive-food'),potableKg=partition('water','potable-source'),
 bodyKg=partition('water','body-water'),wasteKg=partition('water','waste-water');
 return {massByMaterialKg,totalMassKg:sum(Object.values(massByMaterialKg)),sensibleEnergyJ:sum(i.samples.map(s=>s.massKg*cp[s.materialId as keyof typeof cp]*(s.temperatureC+273.15))),
  foodSourceKg,digestiveKg,unrelatedSucroseKg:sum(i.samples.filter(s=>s.materialId==='sucrose'&&!roles.get(s.ownerId)!.some(r=>r==='food-source'||r==='digestive-food')).map(s=>s.massKg)),
  potableKg,bodyKg,wasteKg,unrelatedWaterKg:sum(i.samples.filter(s=>s.materialId==='water'&&!roles.get(s.ownerId)!.some(r=>r==='potable-source'||r==='body-water'||r==='waste-water')).map(s=>s.massKg)),
  grossReferenceJ:massByMaterialKg.sucrose*16490000,dietaryReferenceJ:massByMaterialKg.sucrose*16000000,samples:i.samples.length,revision:i.revision};
}
export function captureNutrition(inv:PhysicalInventory,cons:PhysicalConsumption,registry:NutritionOwnerRegistry):ConsumptionBoundary{
 const state={inventory:inv.snapshot(),consumption:cons.snapshot()};
 inspectNutritionBoundary(state,registry);
 for(const s of state.inventory.samples)check(eq(inv.get(s.sampleId),s),'indexed sample mismatch');
 for(const o of registry.owners)check(eq(inv.forOwner(o.ownerId),state.inventory.samples.filter(s=>s.ownerId===o.ownerId)),'indexed owner mismatch');
 return state;
}
function boundaries(before:ConsumptionBoundary,after:ConsumptionBoundary,reg:NutritionOwnerRegistry){
 const a=inspectNutritionBoundary(before,reg),b=inspectNutritionBoundary(after,reg);
 // All samples are checked exactly below; aggregate sums of unrelated non-grid
 // materials can differ by roundoff if their order changes.
 for(const k of Object.keys(cp) as (keyof typeof cp)[])check(Math.abs(a.massByMaterialKg[k]-b.massByMaterialKg[k])<=1e-12*Math.max(1,a.massByMaterialKg[k]),'material mass mismatch '+k);
 check(Math.abs(a.totalMassKg-b.totalMassKg)<=1e-12*Math.max(1,a.totalMassKg),'total mass mismatch');
 const energyErrorJ=b.sensibleEnergyJ-a.sensibleEnergyJ;
 check(Math.abs(energyErrorJ)<=1e-12*Math.max(1,a.sensibleEnergyJ),'sensible energy mismatch');
 check(Math.abs(a.grossReferenceJ-b.grossReferenceJ)<=1e-12*Math.max(1,a.grossReferenceJ)&&Math.abs(a.dietaryReferenceJ-b.dietaryReferenceJ)<=1e-12*Math.max(1,a.dietaryReferenceJ),'reference content mismatch');
 return {before:a,after:b,energyErrorJ};
}
function rejected(before:ConsumptionBoundary,after:ConsumptionBoundary){check(eq(before,after),'rejected request mutated paired state');}
function transfer(before:ConsumptionBoundary,after:ConsumptionBoundary,from:string,to:string,material:'water'|'sucrose',mass:number,receipt:{inventoryRevision:number;movements:readonly {sourceSampleId:number;transferredSampleId:number;massKg:number}[]}){
 const amount=units(mass),available=ownerMass(before.inventory.samples,from,material);
 check(amount<=available,'insufficient eligible source');
 let remaining=amount,cursor=before.inventory.nextSampleId;
 const moves=[],expected=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
 for(const s of before.inventory.samples.filter(s=>s.ownerId===from&&s.materialId===material)){
  if(!remaining)break;
  const size=units(s.massKg),take=remaining<size?remaining:size;
  const id=take===size?s.sampleId:cursor++;
  if(id!==s.sampleId)expected.set(s.sampleId,{...s,massKg:kg(size-take)});
  expected.set(id,{...s,sampleId:id,ownerId:to,massKg:kg(take)});
  moves.push({sourceSampleId:s.sampleId,transferredSampleId:id,massKg:kg(take)});remaining-=take;
 }
 check(remaining===0n&&eq(receipt.movements,moves),'transfer movement/identity mismatch');
 const revision=before.inventory.revision+Number(amount>0n);
 check(receipt.inventoryRevision===revision&&after.inventory.revision===revision&&after.inventory.nextSampleId===cursor&&
  eq(after.inventory.samples,[...expected.values()].sort((a,b)=>a.sampleId-b.sampleId)),'inventory/sample lifecycle mismatch');
 return revision;
}
/** Null receipt means an actually observed exception, not inferred invalidity. */
export function auditFeedingBoundary(before:ConsumptionBoundary,after:ConsumptionBoundary,reg:NutritionOwnerRegistry,q:FeedingRequest,r:FeedingReceipt|null){
 const result=boundaries(before,after,reg);
 if(!r){rejected(before,after);return {...result,status:'rejected' as const};}
 const c=before.consumption,n=c.nutrition,b=c.bodies.find(b=>b.agentId===q.agentId),d=n?.individuals.find(d=>d.agentId===q.agentId);
 check(n&&b&&d&&q.kind==='feed'&&q.foodProfileId===profile&&d.biologicalProfileId===biological&&n.sources.some(s=>s.sourceOwnerId===q.sourceOwnerId&&s.foodProfileId===profile)&&
  q.sequence===d.lastFeedingSequence+1&&q.expectedInventoryRevision===before.inventory.revision&&q.massKg>0,'invalid committed feeding request');
 const balance=ownerMass(before.inventory.samples,d.digestiveOwnerId,'sucrose')+units(q.massKg);
 check(balance<=units(d.capacityKg),'digestive capacity exceeded');
 const raw=q.massKg*d.hungerReliefPerKg;
 check(Number.isFinite(raw)&&(raw>0||d.hungerReliefPerKg===0),'unrepresentable mapping');
 const mapped=Math.min(1,raw),physiology={...b.physiology,hunger:Math.max(0,b.physiology.hunger-mapped)};
 check(r.version===1&&r.kind==='feed'&&r.status==='succeeded'&&r.agentId===q.agentId&&r.sequence===q.sequence&&r.sourceOwnerId===q.sourceOwnerId&&
  r.digestiveOwnerId===d.digestiveOwnerId&&r.foodProfileId===profile&&r.biologicalProfileId===biological&&r.materialId==='sucrose'&&r.phase==='solid'&&
  r.massKg===q.massKg&&r.digestiveMassKgAfter===kg(balance)&&r.carbohydrateKg===q.massKg&&r.ingestedGrossCombustionEnergyJ===q.massKg*16490000&&
  r.referenceFoodEnergyJ===q.massKg*16000000&&r.metabolicEnergyCreditedJ===0&&r.mappedRelief===mapped&&r.hungerRelief===b.physiology.hunger-physiology.hunger&&eq(r.physiology,physiology),'feeding receipt/relief/energy metadata mismatch');
 const revision=transfer(before,after,q.sourceOwnerId,d.digestiveOwnerId,'sucrose',q.massKg,r);
 check(eq(after.consumption,{...c,inventoryRevision:revision,bodies:c.bodies.map(x=>x.agentId===q.agentId?{...x,physiology}:x),
  nutrition:{...n,individuals:n.individuals.map(x=>x.agentId===q.agentId?{...x,lastFeedingSequence:q.sequence}:x)}}),'feeding changed unrelated physiology or cursor');
 return {...result,status:'committed' as const};
}
/** Separate nutrition-aware water checks; do not filter sucrose out of legacy audit. */
export function auditNutritionDrink(before:ConsumptionBoundary,after:ConsumptionBoundary,reg:NutritionOwnerRegistry,q:DrinkingRequest,r:DrinkingReceipt|null){
 const result=boundaries(before,after,reg);
 if(!r){rejected(before,after);return result;}
 const c=before.consumption,b=c.bodies.find(x=>x.agentId===q.agentId);
 check(b&&q.kind==='drink'&&q.materialId==='water'&&q.phase==='liquid'&&q.massKg>0&&c.sourceOwners.includes(q.sourceOwnerId)&&
  q.sequence===b.lastSequence+1&&q.expectedInventoryRevision===before.inventory.revision,'invalid drink request');
 const balance=ownerMass(before.inventory.samples,b.reservoirOwnerId,'water')+units(q.massKg);
 check(balance<=units(b.config.capacityKg),'body capacity');
 const raw=q.massKg*b.config.thirstReliefPerKg;check(Number.isFinite(raw)&&(raw>0||b.config.thirstReliefPerKg===0),'invalid thirst mapping');
 const mapped=Math.min(1,raw),physiology={...b.physiology,thirst:Math.max(0,b.physiology.thirst-mapped)};
 check(r.version===1&&r.kind==='drink'&&r.status==='succeeded'&&r.agentId===q.agentId&&r.sequence===q.sequence&&r.sourceOwnerId===q.sourceOwnerId&&
  r.reservoirOwnerId===b.reservoirOwnerId&&r.materialId==='water'&&r.phase==='liquid'&&r.massKg===q.massKg&&r.reservoirMassKgAfter===kg(balance)&&
  r.mappedRelief===mapped&&r.thirstRelief===b.physiology.thirst-physiology.thirst&&eq(r.physiology,physiology),'drink receipt/relief');
 const revision=transfer(before,after,q.sourceOwnerId,b.reservoirOwnerId,'water',q.massKg,r);
 check(eq(after.consumption,{...c,inventoryRevision:revision,bodies:c.bodies.map(x=>x.agentId===q.agentId?{...x,physiology,lastSequence:q.sequence}:x)}),'drink changed unrelated state');
 return result;
}
export function auditNutritionTurnover(before:ConsumptionBoundary,after:ConsumptionBoundary,reg:NutritionOwnerRegistry,q:WaterTurnoverRequest,r:WaterTurnoverReceipt|null){
 const result=boundaries(before,after,reg);
 if(!r){rejected(before,after);return result;}
 const c=before.consumption,t=c.waterTurnover,x=t?.individuals.find(x=>x.agentId===q.agentId),b=c.bodies.find(b=>b.agentId===q.agentId);
 check(t&&x&&b&&safe(q.startMs)&&safe(q.endMs)&&q.startMs===x.throughMs&&q.endMs>q.startMs&&q.expectedInventoryRevision===before.inventory.revision,'invalid turnover interval');
 const available=ownerMass(before.inventory.samples,b.reservoirOwnerId,'water'),waste=ownerMass(before.inventory.samples,x.wasteOwnerId,'water');
 const den=3600000000000n,demand=BigInt(x.carryNumerator)+BigInt(x.lossMilligramsPerHour)*(BigInt(q.endMs)-BigInt(q.startMs))*1024n;
 const moved=demand/den<available?demand/den:available,carry=moved===available?0:Number(demand%den);
 check(r.kind==='water-turnover'&&r.version===1&&r.agentId===q.agentId&&r.startMs===q.startMs&&r.endMs===q.endMs&&r.bodyOwnerId===b.reservoirOwnerId&&
  r.wasteOwnerId===x.wasteOwnerId&&r.materialId==='water'&&r.phase==='liquid'&&r.massKg===kg(moved)&&r.bodyMassKgAfter===kg(available-moved)&&r.wasteMassKgAfter===kg(waste+moved)&&
  r.carryNumerator===carry&&r.limitedByAvailableWater===(demand>available*den),'turnover receipt/carry');
 const revision=transfer(before,after,b.reservoirOwnerId,x.wasteOwnerId,'water',r.massKg,r);
 check(eq(after.consumption,{...c,inventoryRevision:revision,waterTurnover:{...t,individuals:t.individuals.map(v=>v.agentId===q.agentId?{...v,throughMs:q.endMs,carryNumerator:carry}:v)}}),'turnover changed physiology or nutrition');
 return result;
}
export function auditNutritionTime(before:ConsumptionBoundary,after:ConsumptionBoundary,reg:NutritionOwnerRegistry,id:number,seconds:number,activity:ActivityOutcome,config?:BiologyConfig){
 const result=boundaries(before,after,reg);
 const c=before.consumption;check(c.bodies.some(b=>b.agentId===id),'unknown time individual');
 check(eq(before.inventory,after.inventory)&&eq(after.consumption,{...c,bodies:c.bodies.map(b=>b.agentId===id?{...b,physiology:advanceBiology(b.physiology,seconds,activity,config)}:b)}),'elapsed biology mutated other authority');
 return result;
}
