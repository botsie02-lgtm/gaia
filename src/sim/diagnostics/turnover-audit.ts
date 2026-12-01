/** Independent adjacent-boundary observer. Never calls the production loss/transfer planner. */
import type { PhysicalInventory, PersistentSample } from '../inventory/index.js';
import type { PhysicalConsumption, WaterTurnoverRequest, WaterTurnoverReceipt, DrinkingRequest, DrinkingReceipt } from '../biology/consumption/index.js';
import { captureConsumption, inspectConsumptionBoundary, auditDrinkingBoundary } from './consumption-audit.js';
import type { ConsumptionBoundary, ConsumptionOwnerRegistry } from './consumption-audit.js';

export interface TurnoverOwnerRegistry {
  readonly owners: readonly {readonly ownerId:string; readonly role:'potable-source'|'body-water'|'waste-water'|'other'}[];
}
const equal=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
function check(ok:unknown,message:string):asserts ok {if(!ok)throw new Error('Turnover audit: '+message);}
const D=1000000n*3600000n;
function quanta(kg:number) {
  check(Number.isSafeInteger(kg*1024)&&kg>=0,'quantity outside safe binary grid');
  return BigInt(kg*1024);
}
function ownerUnits(samples:readonly PersistentSample[],owner:string) {
  return samples.filter(s=>s.ownerId===owner&&s.materialId==='water').reduce((n,s)=>n+quanta(s.massKg),0n);
}
function compatibleRegistry(registry:TurnoverOwnerRegistry):ConsumptionOwnerRegistry {
  return {owners:registry.owners.map(o=>({ownerId:o.ownerId,role:o.role==='potable-source'?'source':o.role==='waste-water'?'other':o.role}))};
}
export function captureTurnover(inv:PhysicalInventory,cons:PhysicalConsumption,registry:TurnoverOwnerRegistry) {
  const state=captureConsumption(inv,cons);
  for(const {ownerId} of registry.owners) {
    const actual=inv.forOwner(ownerId), expected=state.inventory.samples.filter(s=>s.ownerId===ownerId);
    check(equal(actual,expected),'owner index mismatch '+ownerId);
  }
  inspectTurnoverBoundary(state,registry);
  return state;
}
export function inspectTurnoverBoundary(state:ConsumptionBoundary,registry:TurnoverOwnerRegistry) {
  const report=inspectConsumptionBoundary(state,compatibleRegistry(registry));
  const turnover=state.consumption.waterTurnover;
  check(turnover,'missing enabled turnover state');
  const waste=registry.owners.filter(o=>o.role==='waste-water').map(o=>o.ownerId).sort();
  check(equal(waste,[...turnover.wasteOwners].sort()),'waste registry mismatch');
  const roles=new Map(registry.owners.map(o=>[o.ownerId,o.role]));
  let wasteUnits=0n, previous=0;
  for(const id of waste) {
    const m=/^waste-water:([1-9][0-9]*)$/.exec(id);
    check(m&&Number.isSafeInteger(Number(m[1]))&&String(Number(m[1]))===m[1],'invalid waste identity');
    const samples=state.inventory.samples.filter(s=>s.ownerId===id);
    check(samples.every(s=>s.materialId==='water'&&s.phase==='liquid'),'nonwater waste');
    const units=ownerUnits(samples,id);
    check(units<=BigInt(Number.MAX_SAFE_INTEGER),'waste capacity');
    wasteUnits+=units;
  }
  for(const s of state.inventory.samples) {
    const role=roles.get(s.ownerId);
    check(!s.ownerId.startsWith('waste-water:')||role==='waste-water','undeclared waste');
    if(s.materialId==='water')quanta(s.massKg);
  }
  for(const t of turnover.individuals) {
    const b=state.consumption.bodies.find(b=>b.agentId===t.agentId);
    check(b&&t.agentId>previous&&roles.get(t.wasteOwnerId)==='waste-water','invalid turnover individual/destination');
    previous=t.agentId;
    check(Number.isSafeInteger(t.lossMilligramsPerHour)&&t.lossMilligramsPerHour>=0&&Number.isSafeInteger(t.throughMs)&&t.throughMs>=0&&
      Number.isSafeInteger(t.carryNumerator)&&t.carryNumerator>=0&&BigInt(t.carryNumerator)<D,'invalid progression fields');
    if(t.throughMs===0||t.lossMilligramsPerHour===0||ownerUnits(state.inventory.samples,b.reservoirOwnerId)===0n)check(t.carryNumerator===0,'unbacked carry');
  }
  const potableUnits=registry.owners.filter(o=>o.role==='potable-source').reduce((n,o)=>n+ownerUnits(state.inventory.samples,o.ownerId),0n);
  const bodyUnits=registry.owners.filter(o=>o.role==='body-water').reduce((n,o)=>n+ownerUnits(state.inventory.samples,o.ownerId),0n);
  const unrelatedUnits=registry.owners.filter(o=>o.role==='other').reduce((n,o)=>n+ownerUnits(state.inventory.samples,o.ownerId),0n);
  const allUnits=state.inventory.samples.filter(s=>s.materialId==='water').reduce((n,s)=>n+quanta(s.massKg),0n);
  check(allUnits===potableUnits+bodyUnits+wasteUnits+unrelatedUnits,'water partition mismatch');
  // Scope: safe aggregate grid fixture (individual production bounds may be larger in aggregate).
  check(allUnits<=BigInt(Number.MAX_SAFE_INTEGER),'aggregate water outside audit safe grid');
  return {...report,wasteWaterKg:Number(wasteUnits)/1024,unrelatedWaterKg:Number(unrelatedUnits)/1024,
    potableWaterKg:Number(potableUnits)/1024,bodyWaterKg:Number(bodyUnits)/1024};
}
function conserve(a:ReturnType<typeof inspectTurnoverBoundary>,b:ReturnType<typeof inspectTurnoverBoundary>) {
  const massErrorKg=Object.fromEntries(Object.entries(a.massByMaterialKg).map(([k,v])=>[k,b.massByMaterialKg[k as keyof typeof b.massByMaterialKg]-v]));
  for(const [k,v] of Object.entries(massErrorKg))check(Math.abs(v)<=Math.abs(a.massByMaterialKg[k as keyof typeof a.massByMaterialKg])*1e-12,'material conservation '+k);
  check(b.massByMaterialKg.water===a.massByMaterialKg.water,'exact water mass discrepancy');
  check(Math.abs(b.totalMassKg-a.totalMassKg)<=Math.abs(a.totalMassKg)*1e-12,'total mass discrepancy');
  const energyErrorJ=b.sensibleEnergyJ-a.sensibleEnergyJ;
  check(Math.abs(energyErrorJ)<=Math.abs(a.sensibleEnergyJ)*1e-12,'sensible energy discrepancy');
  return {massErrorKg,energyErrorJ};
}
/** Null receipt must come from an observed exception, not an inferred failure.
 * No intervening action/time/thermal operation permitted between boundaries. */
export function auditTurnoverBoundary(before:ConsumptionBoundary,after:ConsumptionBoundary,
  registry:TurnoverOwnerRegistry,request:WaterTurnoverRequest,receipt:WaterTurnoverReceipt|null) {
  const a=inspectTurnoverBoundary(before,registry),b=inspectTurnoverBoundary(after,registry);
  const errors=conserve(a,b);
  if(receipt===null) {
    check(equal(before,after),'rejection changed paired snapshot');
    return {status:'rejected' as const,massKg:0,...errors,after:b};
  }
  const old=before.consumption.waterTurnover!, next=after.consumption.waterTurnover!;
  const t=old.individuals.find(t=>t.agentId===request.agentId),body=before.consumption.bodies.find(b=>b.agentId===request.agentId);
  check(t&&body,'unknown turnover individual');
  check(Number.isSafeInteger(request.startMs)&&Number.isSafeInteger(request.endMs)&&request.startMs===t.throughMs&&
    request.endMs>request.startMs&&request.expectedInventoryRevision===before.inventory.revision,'invalid committed request');
  const available=ownerUnits(before.inventory.samples,body.reservoirOwnerId);
  const waste=ownerUnits(before.inventory.samples,t.wasteOwnerId);
  const demand=BigInt(t.carryNumerator)+BigInt(t.lossMilligramsPerHour)*(BigInt(request.endMs)-BigInt(request.startMs))*1024n;
  const bounded=demand>available*D?available*D:demand;
  const moved=bounded/D, carry=moved===available?0:Number(demand-moved*D);
  const massKg=Number(moved)/1024;
  const revision=before.inventory.revision+Number(moved>0n);
  check(receipt.version===1&&receipt.kind==='water-turnover'&&receipt.agentId===request.agentId&&receipt.startMs===request.startMs&&
    receipt.endMs===request.endMs&&receipt.bodyOwnerId===body.reservoirOwnerId&&receipt.wasteOwnerId===t.wasteOwnerId&&
    receipt.materialId==='water'&&receipt.phase==='liquid'&&receipt.massKg===massKg&&receipt.carryNumerator===carry&&
    receipt.limitedByAvailableWater===(demand>available*D)&&receipt.inventoryRevision===revision&&after.inventory.revision===revision,'receipt demand/cursor mismatch');
  check(receipt.bodyMassKgAfter===Number(available-moved)/1024&&receipt.wasteMassKgAfter===Number(waste+moved)/1024,'receipt balance mismatch');
  const expected=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
  let cursor=before.inventory.nextSampleId, prefix=0n;
  const movements=[];
  for(const s of before.inventory.samples.filter(s=>s.ownerId===body.reservoirOwnerId)) {
    const size=quanta(s.massKg);
    const end=prefix+size;
    const take=moved<=prefix?0n:moved>=end?size:moved-prefix;
    prefix=end;
    if(take===0n)continue;
    const id=take===size?s.sampleId:cursor++;
    const takeKg=Number(take)/1024;
    if(id!==s.sampleId)expected.set(s.sampleId,{...s,massKg:Number(size-take)/1024});
    expected.set(id,{...s,sampleId:id,ownerId:t.wasteOwnerId,massKg:takeKg});
    movements.push({sourceSampleId:s.sampleId,transferredSampleId:id,massKg:takeKg});
  }
  check(equal(receipt.movements,movements)&&after.inventory.nextSampleId===cursor&&
    equal(after.inventory.samples,[...expected.values()].sort((a,b)=>a.sampleId-b.sampleId)),'sample lifecycle or movement mismatch');
  const expectedTurnover={...old,individuals:old.individuals.map(s=>s.agentId===t.agentId?{...s,throughMs:request.endMs,carryNumerator:carry}:s)};
  check(equal(next,expectedTurnover),'turnover state/carry mismatch');
  check(equal(after.consumption,{...before.consumption,inventoryRevision:revision,waterTurnover:expectedTurnover}),
    'turnover changed physiology, drinking sequence or unrelated authority state');
  check(a.bodyWaterKg-b.bodyWaterKg===massKg&&b.wasteWaterKg-a.wasteWaterKg===massKg&&a.potableWaterKg===b.potableWaterKg&&
    a.unrelatedWaterKg===b.unrelatedWaterKg,'water compartment delta mismatch');
  return {status:'committed' as const,massKg,...errors,after:b};
}
/** Keep the existing independent drinking contract, add waste and timing invariants. */
export function auditTurnoverDrink(before:ConsumptionBoundary,after:ConsumptionBoundary,registry:TurnoverOwnerRegistry,
  request:DrinkingRequest,receipt:DrinkingReceipt|null) {
  const a=inspectTurnoverBoundary(before,registry),b=inspectTurnoverBoundary(after,registry);
  check(equal(before.consumption.waterTurnover,after.consumption.waterTurnover),'drink changed turnover progression');
  check(a.wasteWaterKg===b.wasteWaterKg,'drink changed waste');
  if(receipt)check(registry.owners.some(o=>o.ownerId===request.sourceOwnerId&&o.role==='potable-source'),'nonpotable committed drink');
  return auditDrinkingBoundary(before,after,compatibleRegistry(registry),request,receipt);
}
