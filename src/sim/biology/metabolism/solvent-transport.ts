import type { PhysicalInventory, InventoryOperation, InventoryReceipt } from '../../inventory/index.js';
import type { PhysicalConsumption } from '../consumption/index.js';
import { SUCROSE_FOOD_PROFILE } from '../nutrition/index.js';
import { compartmentOwnerId, MS_PER_HOUR, record, safeInteger } from './compartments.js';
import { validateTransportNg, transportKgToNg, transportNgToKg, transportSplitKg } from './transport-mass.js';
export * from './transport-mass.js';

/** Only preallocated pure liquid water between dedicated solvent owners.
 * No legacy owner, resource owner, solution, gas or reaction product route. */
export type SolventRole = 'digestive-solvent' | 'absorbed-nutrients';
export interface SolventCompartment {
  readonly role: SolventRole;
  readonly capacityNg: number;
}
export interface SolventPermission {
  readonly from: SolventRole;
  readonly to: SolventRole;
  readonly rateNgPerHour: number;
}
export interface SolventTransportConfig {
  readonly agentId: number;
  readonly compartments: readonly SolventCompartment[];
  readonly permissions: readonly SolventPermission[];
}
export interface SolventTransportSnapshot {
  readonly version: 1;
  readonly config: SolventTransportConfig;
  readonly inventoryRevision: number;
  readonly throughMs: number;
}
export interface SolventSelection {
  readonly sampleId: number;
  readonly massNg: number;
}
export interface SolventTransportRequest {
  readonly kind: 'solvent-transport';
  readonly agentId: number;
  readonly from: SolventRole;
  readonly to: SolventRole;
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
  /** Explicit all-or-nothing selection. Empty array is a completed no-op. */
  readonly selections: readonly SolventSelection[];
}
export interface SolventMovement extends SolventSelection {
  readonly transferredSampleId: number;
  readonly beforeMassNg: number;
  readonly remainingMassNg: number;
  readonly massKg: number;
  readonly temperatureC: number;
}
export interface SolventTransportReceipt {
  readonly version: 1;
  readonly kind: 'solvent-transport';
  readonly status: 'committed' | 'no-op';
  readonly agentId: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly fromOwnerId: string;
  readonly toOwnerId: string;
  readonly materialId: 'water';
  readonly phase: 'liquid';
  readonly massNg: number;
  readonly massKg: number;
  readonly sourceMassNgAfter: number;
  readonly destinationMassNgAfter: number;
  readonly inventoryRevision: number;
  readonly movements: readonly SolventMovement[];
  readonly inventoryReceipt: InventoryReceipt | null;
}
const roles: readonly SolventRole[] = Object.freeze(['digestive-solvent','absorbed-nutrients']);
function role(value: SolventRole): SolventRole {
  if (!roles.includes(value)) throw new RangeError('Protected or unsupported transport owner role');
  return value;
}
function copyConfig(config: SolventTransportConfig): SolventTransportConfig {
  record(config,'solvent transport config');
  const agentId = safeInteger(config.agentId,'agent ID',1);
  if (!Array.isArray(config.compartments) || config.compartments.length !== 2 ||
      !Array.isArray(config.permissions) || config.permissions.length > 2) {
    throw new RangeError('Expected two solvent compartments and bounded permission registry');
  }
  const compartments = config.compartments.map(c => {
    record(c,'solvent compartment');
    return Object.freeze({ role:role(c.role), capacityNg:validateTransportNg(c.capacityNg) });
  });
  if (new Set(compartments.map(c=>c.role)).size !== 2) throw new RangeError('Duplicate solvent compartment');
  const permissions: SolventPermission[] = [];
  for (const p of config.permissions as readonly SolventPermission[]) {
    record(p,'solvent permission');
    const from = role(p.from), to = role(p.to);
    if (from === to || permissions.some(x=>x.from===from && x.to===to)) throw new RangeError('Invalid or duplicate transport route');
    permissions.push(Object.freeze({from,to,rateNgPerHour:validateTransportNg(p.rateNgPerHour)}));
  }
  return Object.freeze({agentId,
    compartments:Object.freeze(compartments.sort((a,b)=>roles.indexOf(a.role)-roles.indexOf(b.role))),
    permissions:Object.freeze(permissions.sort((a,b)=>roles.indexOf(a.from)-roles.indexOf(b.from)))});
}
const authorities = new WeakMap<PhysicalInventory,Set<number>>();
export const MAX_TRANSPORT_SELECTIONS = 64;

/** Privileged independent executor. The trusted caller pairs the existing
 * consumption authority with its inventory and exclusively schedules these
 * two dedicated owners. No raw inventory mutation outside that contract. */
export class SolventTransport {
  readonly #inventory: PhysicalInventory;
  readonly #config: SolventTransportConfig;
  #throughMs: number;

  private constructor(inventory: PhysicalInventory, consumption: PhysicalConsumption,
    config: SolventTransportConfig, throughMs: number) {
    this.#inventory = inventory;
    this.#config = copyConfig(config);
    this.#throughMs = safeInteger(throughMs,'transport time');
    const agentId = this.#config.agentId;
    const body = consumption.getBody(agentId);
    const nutrition = consumption.getNutrition(agentId);
    const snapshot = consumption.snapshot();
    if (snapshot.inventoryRevision !== inventory.revision ||
        nutrition.biologicalProfileId !== SUCROSE_FOOD_PROFILE.biologicalProfileId ||
        body.reservoirOwnerId !== compartmentOwnerId(agentId,'body-water') ||
        nutrition.digestiveOwnerId !== compartmentOwnerId(agentId,'digestive-food')) {
      throw new RangeError('Incompatible paired consumption registration');
    }
    // No registered source, body, digestive or waste owner can match these
    // derived namespaces. Explicit check also protects future registry changes.
    const protectedOwners = new Set<string>([
      ...snapshot.sourceOwners, ...snapshot.bodies.map(b=>b.reservoirOwnerId),
      ...(snapshot.nutrition?.sources.map(s=>s.sourceOwnerId) ?? []),
      ...(snapshot.nutrition?.individuals.map(s=>s.digestiveOwnerId) ?? []),
      ...(snapshot.waterTurnover?.wasteOwners ?? []),
    ]);
    for (const c of this.#config.compartments) {
      if (protectedOwners.has(this.#owner(c.role))) throw new RangeError('Protected consumption owner');
      this.#massNg(c.role);
    }
    let registered = authorities.get(inventory);
    if (registered?.has(agentId)) throw new RangeError('Solvent transport authority already exists');
    if (!registered) { registered = new Set(); authorities.set(inventory,registered); }
    registered.add(agentId);
  }
  static initialize(inventory: PhysicalInventory, consumption: PhysicalConsumption,
    config: SolventTransportConfig): SolventTransport {
    return new SolventTransport(inventory,consumption,config,0);
  }
  static restore(inventory: PhysicalInventory, consumption: PhysicalConsumption,
    snapshot: SolventTransportSnapshot): SolventTransport {
    record(snapshot,'transport snapshot');
    if (snapshot.version !== 1 || safeInteger(snapshot.inventoryRevision,'inventory revision') !== inventory.revision) {
      throw new RangeError('Incompatible transport snapshot revision or version');
    }
    return new SolventTransport(inventory,consumption,snapshot.config,snapshot.throughMs);
  }
  #owner(r: SolventRole): string { return compartmentOwnerId(this.#config.agentId,role(r)); }
  #capacity(r: SolventRole): number { return this.#config.compartments.find(c=>c.role===role(r))!.capacityNg; }
  #massNg(r: SolventRole): number {
    const ownerId = this.#owner(r);
    const cap = this.#capacity(r);
    let remaining = cap;
    for (const sample of this.#inventory.forOwner(ownerId)) {
      if (sample.ownerId !== ownerId || sample.materialId !== 'water' || sample.phase !== 'liquid' ||
          this.#inventory.get(sample.sampleId) !== sample) throw new RangeError('Incompatible solvent sample');
      const n = validateTransportNg(transportKgToNg(sample.massKg),1);
      if (n > remaining) throw new RangeError('Solvent compartment exceeds capacity');
      remaining -= n;
    }
    return cap - remaining;
  }
  massNg(r: SolventRole): number { return this.#massNg(r); }
  snapshot(): SolventTransportSnapshot {
    for (const c of this.#config.compartments) this.#massNg(c.role);
    return Object.freeze({version:1,config:this.#config,inventoryRevision:this.#inventory.revision,throughMs:this.#throughMs});
  }

  /** One completed interval, one atomic transaction when positive movement.
   * No physiology, reaction, heat operation, implicit water or rate debt. */
  advance(request: SolventTransportRequest): SolventTransportReceipt {
    record(request,'transport request');
    const {kind,agentId,from,to,startMs,endMs,expectedInventoryRevision,selections} = request;
    if (kind !== 'solvent-transport' || agentId !== this.#config.agentId) throw new RangeError('Incompatible transport request');
    const fromOwnerId = this.#owner(from), toOwnerId = this.#owner(to);
    const permission = this.#config.permissions.find(p=>p.from===from && p.to===to);
    if (!permission) throw new RangeError('Unregistered transport permission');
    safeInteger(startMs,'interval start');
    safeInteger(endMs,'interval end',1);
    if (startMs !== this.#throughMs || endMs <= startMs) throw new RangeError('Duplicate or noncontiguous transport interval');
    if (safeInteger(expectedInventoryRevision,'inventory revision') !== this.#inventory.revision) throw new RangeError('Stale inventory revision');
    if (!Array.isArray(selections) || selections.length > MAX_TRANSPORT_SELECTIONS) throw new RangeError('Invalid selection budget');
    const selected: SolventSelection[] = [];
    const seen = new Set<number>();
    for (const item of selections as readonly SolventSelection[]) {
      record(item,'transport selection');
      const sampleId = safeInteger(item.sampleId,'sample ID',1);
      if (seen.has(sampleId)) throw new RangeError('Duplicate selected sample');
      seen.add(sampleId);
      selected.push({sampleId,massNg:validateTransportNg(item.massNg,1)});
    }
    selected.sort((a,b)=>a.sampleId-b.sampleId);
    const sourceBefore = this.#massNg(from), destinationBefore = this.#massNg(to);
    let capacity = this.#capacity(to)-destinationBefore;
    let sourceRemaining = sourceBefore;
    const operations: InventoryOperation[] = [];
    const movements: SolventMovement[] = [];
    let nextId = this.#inventory.nextSampleId;
    for (const item of selected) {
      const sample = this.#inventory.get(item.sampleId);
      if (!sample || sample.ownerId !== fromOwnerId || sample.materialId !== 'water' || sample.phase !== 'liquid') {
        throw new RangeError('Unknown or unauthorized source sample');
      }
      const beforeMassNg = transportKgToNg(sample.massKg);
      if (item.massNg > beforeMassNg || item.massNg > sourceRemaining) throw new RangeError('Insufficient selected water');
      if (item.massNg > capacity) throw new RangeError('Insufficient destination capacity');
      capacity -= item.massNg;
      sourceRemaining -= item.massNg;
      const remainingMassNg = beforeMassNg-item.massNg;
      let transferredSampleId = item.sampleId;
      const massKg = remainingMassNg === 0 ? sample.massKg : transportSplitKg(sample.massKg,item.massNg);
      if (remainingMassNg > 0) {
        transferredSampleId = safeInteger(nextId,'next sample ID',1);
        nextId++;
        operations.push({kind:'split',sampleId:item.sampleId,massKg});
      }
      operations.push({kind:'transfer',sampleId:transferredSampleId,fromOwnerId,toOwnerId});
      movements.push(Object.freeze({...item,transferredSampleId,beforeMassNg,remainingMassNg,massKg,temperatureC:sample.temperatureC}));
    }
    const massNg = sourceBefore-sourceRemaining;
    if (BigInt(massNg)*BigInt(MS_PER_HOUR) > BigInt(permission.rateNgPerHour)*BigInt(endMs-startMs)) {
      throw new RangeError('Transport exceeds interval rate budget');
    }
    const revision = safeInteger(expectedInventoryRevision+(massNg>0?1:0),'next inventory revision');
    const base = Object.freeze({
      version:1 as const,kind:'solvent-transport' as const,status:massNg>0?'committed' as const:'no-op' as const,
      agentId,startMs,endMs,fromOwnerId,toOwnerId,materialId:'water' as const,phase:'liquid' as const,
      massNg,massKg:transportNgToKg(massNg),sourceMassNgAfter:sourceRemaining,
      destinationMassNgAfter:this.#capacity(to)-capacity,inventoryRevision:revision,movements:Object.freeze(movements),
    });
    // Existing transaction publishes all records or throws before any commit.
    // Predicted IDs and remainder encodings were fixed by its documented
    // ordered split/transfer rules. Nothing failure-capable after commit.
    const inventoryReceipt = massNg>0 ? this.#inventory.transact(expectedInventoryRevision,operations) : null;
    this.#throughMs = endMs;
    return Object.freeze({...base,inventoryReceipt});
  }
}
