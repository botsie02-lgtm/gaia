/** Privileged observer only; no production mutations or policy inputs. */
import type { PhysicalInventory, InventorySnapshot, PersistentSample } from '../inventory/index.js';
import type { PhysicalConsumption, ConsumptionSnapshot, DrinkingRequest, DrinkingReceipt } from '../biology/consumption/index.js';
import { getMaterial } from '../materials/index.js';

export interface AuditOwner { readonly ownerId: string; readonly role: 'source' | 'body-water' | 'other' }
/** Caller supplies live owners, including empty sources and reservoirs. Not an authorization proof. */
export interface ConsumptionOwnerRegistry { readonly owners: readonly AuditOwner[] }
export interface ConsumptionBoundary { readonly inventory: InventorySnapshot; readonly consumption: ConsumptionSnapshot }
const keys = ['wood','stone','water','charcoal','ash'] as const;
const equal = (a: unknown,b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function requireAudit(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error('Consumption audit: ' + message);
}
function sum(values: readonly number[]): number {
  let total = 0, correction = 0;
  for (const v of values) { const y = v - correction, next = total + y; correction = (next-total)-y; total = next; }
  requireAudit(Number.isFinite(total), 'nonfinite aggregate');
  return total;
}
function sameSample(a: PersistentSample,b: PersistentSample) {
  return a.sampleId===b.sampleId && a.ownerId===b.ownerId && a.materialId===b.materialId &&
    a.massKg===b.massKg && a.phase===b.phase && a.temperatureC===b.temperatureC;
}
export function captureConsumption(inventory: PhysicalInventory, consumption: PhysicalConsumption): ConsumptionBoundary {
  const state = { inventory: inventory.snapshot(), consumption: consumption.snapshot() };
  requireAudit(state.consumption.solventProvisioning === undefined, 'unsupported solvent provisioning boundary');
  for (const s of state.inventory.samples) {
    const indexed = inventory.get(s.sampleId);
    requireAudit(indexed && sameSample(s,indexed), 'sample lookup mismatch');
  }
  const owners = new Set([...state.inventory.samples.map(s=>s.ownerId),...state.consumption.sourceOwners,...state.consumption.bodies.map(b=>b.reservoirOwnerId)]);
  for (const owner of owners) {
    const expected = state.inventory.samples.filter(s=>s.ownerId===owner);
    const actual = inventory.forOwner(owner);
    requireAudit(expected.length===actual.length && expected.every((s,i)=>sameSample(s,actual[i]!)), 'owner index mismatch');
  }
  return state;
}
export function inspectConsumptionBoundary(state: ConsumptionBoundary, registry: ConsumptionOwnerRegistry) {
  const roles = new Map<string,AuditOwner['role']>();
  for (const owner of registry.owners) {
    requireAudit(typeof owner.ownerId==='string' && owner.ownerId.trim()===owner.ownerId && owner.ownerId.length>0 &&
      ['source','body-water','other'].includes(owner.role) && !roles.has(owner.ownerId), 'invalid/duplicate registered owner');
    roles.set(owner.ownerId,owner.role);
  }
  const {inventory:i,consumption:c}=state;
  requireAudit(c.solventProvisioning === undefined, 'unsupported solvent provisioning boundary');
  requireAudit(i.version===1 && c.version===1 && i.revision===c.inventoryRevision &&
    Number.isSafeInteger(i.revision) && i.revision>=0 && Number.isSafeInteger(i.nextSampleId) && i.nextSampleId>0,'invalid revision/cursor');
  const sources = new Set(c.sourceOwners);
  const bodies = new Map(c.bodies.map(b=>[b.reservoirOwnerId,b]));
  requireAudit(sources.size===c.sourceOwners.length && bodies.size===c.bodies.length,'duplicate authority owner');
  for (const source of sources) requireAudit(roles.get(source)==='source','unregistered source');
  for (const b of c.bodies) requireAudit(roles.get(b.reservoirOwnerId)==='body-water' && b.reservoirOwnerId==='body-water:'+b.agentId,'unregistered body');
  for (const [id,role] of roles) {
    if(role==='source') requireAudit(sources.has(id as typeof c.sourceOwners[number]),'source missing from consumption authority');
    if(role==='body-water') requireAudit(bodies.has(id as typeof c.bodies[number]['reservoirOwnerId']),'body missing from consumption authority');
  }
  let last=0;
  for (const s of i.samples) {
    requireAudit(Number.isSafeInteger(s.sampleId) && s.sampleId>last && s.sampleId<i.nextSampleId,'sample identity/order');
    last=s.sampleId;
    requireAudit(roles.has(s.ownerId),'orphan owner '+s.ownerId);
    requireAudit((keys as readonly string[]).includes(s.materialId) && s.phase===getMaterial(s.materialId).phase &&
      Number.isFinite(s.massKg) && s.massKg>0 && Number.isFinite(s.temperatureC) && s.temperatureC>=-273.15,'invalid sample');
    if(roles.get(s.ownerId)==='body-water') requireAudit(s.materialId==='water' && s.phase==='liquid','incompatible body contents');
  }
  const massByMaterialKg=Object.fromEntries(keys.map(m=>[m,sum(i.samples.filter(s=>s.materialId===m).map(s=>s.massKg))])) as Record<typeof keys[number],number>;
  const sourceWaterKg=sum(i.samples.filter(s=>s.materialId==='water'&&roles.get(s.ownerId)==='source').map(s=>s.massKg));
  const retainedWaterKg=sum(i.samples.filter(s=>s.materialId==='water'&&roles.get(s.ownerId)==='body-water').map(s=>s.massKg));
  for (const b of c.bodies) {
    const mass=sum(i.samples.filter(s=>s.ownerId===b.reservoirOwnerId).map(s=>s.massKg));
    requireAudit(Number.isSafeInteger(mass*1024) && mass<=b.config.capacityKg,'reservoir capacity/grid');
  }
  return {massByMaterialKg,totalMassKg:sum(Object.values(massByMaterialKg)),sourceWaterKg,retainedWaterKg,
    sensibleEnergyJ:sum(i.samples.map(s=>s.massKg*getMaterial(s.materialId).specificHeatJPerKgK*(s.temperatureC+273.15))),
    samples:i.samples.length,revision:i.revision};
}
/** Validate one completed executor boundary. No intervening time or external mutations allowed.
 * Null receipt means caller observed a rejected request; do not infer success from intent. */
export function auditDrinkingBoundary(before: ConsumptionBoundary, after: ConsumptionBoundary,
  registry: ConsumptionOwnerRegistry, request: DrinkingRequest, receipt: DrinkingReceipt|null) {
  const a=inspectConsumptionBoundary(before,registry), b=inspectConsumptionBoundary(after,registry);
  // Exact for representable grid fixtures; for arbitrary unrelated off-grid mass use
  // a relative numerical tolerance. Identity reconstruction below checks exact movement.
  const massErrorKg=Object.fromEntries(keys.map(m=>[m,b.massByMaterialKg[m]-a.massByMaterialKg[m]]));
  for(const m of keys) requireAudit(Math.abs(massErrorKg[m]!)<=Math.abs(a.massByMaterialKg[m])*1e-12,'material mass discrepancy '+m);
  const energyErrorJ=b.sensibleEnergyJ-a.sensibleEnergyJ;
  requireAudit(Math.abs(energyErrorJ)<=Math.abs(a.sensibleEnergyJ)*1e-12,'sensible energy discrepancy');
  if(!receipt) {
    requireAudit(equal(before,after),'rejected drink changed paired state');
    return {status:'rejected' as const,massKg:0,relief:0,massErrorKg,energyErrorJ,sourceWaterKg:b.sourceWaterKg,retainedWaterKg:b.retainedWaterKg,samples:b.samples};
  }
  const old=before.consumption.bodies.find(x=>x.agentId===request.agentId);
  requireAudit(old,'missing requested body');
  requireAudit(request.kind==='drink' && request.materialId==='water' && request.phase==='liquid' &&
    receipt.version===1 && receipt.kind==='drink' && receipt.status==='succeeded' && receipt.materialId==='water' && receipt.phase==='liquid' &&
    receipt.agentId===request.agentId && receipt.sequence===request.sequence && request.sequence===old.lastSequence+1 &&
    receipt.sourceOwnerId===request.sourceOwnerId && receipt.reservoirOwnerId===old.reservoirOwnerId &&
    request.expectedInventoryRevision===before.inventory.revision && receipt.inventoryRevision===before.inventory.revision+1 &&
    after.inventory.revision===receipt.inventoryRevision && receipt.massKg===request.massKg &&
    Number.isSafeInteger(request.massKg*1024) && request.massKg>0,'receipt/request/revision mismatch');
  const expected=new Map(before.inventory.samples.map(s=>[s.sampleId,s]));
  let remaining=request.massKg,cursor=before.inventory.nextSampleId;
  const movements=[];
  for(const s of before.inventory.samples) {
    if(remaining===0) break;
    if(s.ownerId!==request.sourceOwnerId||s.materialId!=='water'||s.phase!=='liquid') continue;
    const take=Math.min(remaining,s.massKg);
    const id=take===s.massKg?s.sampleId:cursor++;
    if(id!==s.sampleId) expected.set(s.sampleId,{...s,massKg:s.massKg-take});
    expected.set(id,{...s,sampleId:id,massKg:take,ownerId:old.reservoirOwnerId});
    movements.push({sourceSampleId:s.sampleId,transferredSampleId:id,massKg:take});
    remaining-=take;
  }
  requireAudit(remaining===0 && equal(movements,receipt.movements),'receipt movements do not match ordered physical transfer');
  requireAudit(after.inventory.nextSampleId===cursor && after.inventory.samples.length===expected.size &&
    after.inventory.samples.every(s=>expected.has(s.sampleId)&&sameSample(s,expected.get(s.sampleId)!)),'sample lifecycle/transfer mismatch');
  const mapped=Math.min(1,request.massKg*old.config.thirstReliefPerKg);
  const physiology={...old.physiology,thirst:Math.max(0,old.physiology.thirst-mapped)};
  const relief=old.physiology.thirst-physiology.thirst;
  const expectedBodies=before.consumption.bodies.map(x=>x.agentId===old.agentId?{...x,physiology,lastSequence:request.sequence}:x);
  requireAudit(equal(after.consumption.bodies,expectedBodies)&&equal(before.consumption.sourceOwners,after.consumption.sourceOwners)&&
    equal(receipt.physiology,physiology)&&receipt.mappedRelief===mapped&&receipt.thirstRelief===relief,'relief or individual state mismatch');
  const retained=sum(after.inventory.samples.filter(s=>s.ownerId===old.reservoirOwnerId).map(s=>s.massKg));
  requireAudit(retained===receipt.reservoirMassKgAfter,'receipt reservoir mismatch');
  requireAudit(a.sourceWaterKg-b.sourceWaterKg===request.massKg && b.retainedWaterKg-a.retainedWaterKg===request.massKg,'source/body mass mismatch (grid fixture)');
  return {status:'succeeded' as const,massKg:request.massKg,relief,massErrorKg,energyErrorJ,sourceWaterKg:b.sourceWaterKg,retainedWaterKg:b.retainedWaterKg,samples:b.samples};
}
