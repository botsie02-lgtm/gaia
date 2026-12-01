/** Independent adjacent maintenance-boundary observer; no production planner import. */
import type { InventorySnapshot, PersistentSample } from '../index.js';
import type { ConsumptionSnapshot } from '../../biology/consumption/index.js';
import type { MaintenanceCursor, MaintenanceRequest, MaintenanceReceipt } from './index.js';
import { getMaterial } from '../../materials/index.js';

export interface MaintenanceBoundary {
  readonly inventory: InventorySnapshot;
  readonly consumption: ConsumptionSnapshot;
  readonly cursor: MaintenanceCursor;
}
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error('Waste maintenance audit: ' + message);
}
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const energy = (s: PersistentSample) => s.massKg * getMaterial(s.materialId).specificHeatJPerKgK * (s.temperatureC + 273.15);
const compatible = (a: PersistentSample, b: PersistentSample) =>
  a.ownerId === b.ownerId && a.materialId === b.materialId && a.phase === b.phase && a.temperatureC === b.temperatureC;
function same(a: PersistentSample, b: PersistentSample): boolean {
  return a.sampleId === b.sampleId && compatible(a,b) && a.massKg === b.massKg;
}
function inspect(boundary: MaintenanceBoundary) {
  const {inventory, consumption} = boundary;
  check(inventory.version === 1 && consumption.version === 1 &&
    Number.isSafeInteger(inventory.revision) && inventory.revision >= 0 &&
    Number.isSafeInteger(inventory.nextSampleId) && inventory.nextSampleId > 0 &&
    inventory.revision === consumption.inventoryRevision && consumption.waterTurnover, 'invalid paired boundary');
  const waste = new Set(consumption.waterTurnover.wasteOwners);
  const wasteUnits = new Map<string,bigint>();
  const mass = new Map<string,number>();
  let last = 0, sum = 0, correction = 0;
  for (const s of inventory.samples) {
    check(Number.isSafeInteger(s.sampleId) && s.sampleId > last && s.sampleId < inventory.nextSampleId, 'invalid identity');
    last = s.sampleId;
    const material = getMaterial(s.materialId);
    check(s.phase === material.phase && Number.isFinite(s.massKg) && s.massKg > 0 &&
      Number.isFinite(s.temperatureC) && s.temperatureC >= -273.15 && Number.isFinite(energy(s)), 'invalid physical sample');
    if (s.ownerId.startsWith('waste-water:')) {
      const q = s.massKg * 1024;
      check(waste.has(s.ownerId as never) && s.materialId === 'water' && s.phase === 'liquid' &&
        Number.isSafeInteger(q) && q > 0, 'invalid registered waste holdings');
      const next = (wasteUnits.get(s.ownerId) ?? 0n) + BigInt(q);
      check(next <= BigInt(Number.MAX_SAFE_INTEGER), 'waste capacity');
      wasteUnits.set(s.ownerId,next);
    }
    mass.set(s.materialId,(mass.get(s.materialId) ?? 0) + s.massKg);
    const y = energy(s)-correction, next = sum+y;
    correction = (next-sum)-y; sum = next;
  }
  check(Number.isFinite(sum) && [...mass.values()].every(Number.isFinite), 'aggregate overflow');
  return {mass,energy:sum,wasteUnits};
}

/** Observes the complete synchronous phase immediately before/after, including
 * a returned failure prefix. Never infer an exception from missing receipts.
 * Reconstructs actual IDs and numerical quantities from the pre-call samples;
 * independently derives pairing by scanning earlier unmatched records, not
 * by calling the production grouping/planner. Only safe aggregate fixtures.
 * Controller authorization, genuine time labels and pairing remain trusted. */
export function verifyMaintenanceBoundary(before: MaintenanceBoundary, after: MaintenanceBoundary,
  request: MaintenanceRequest, receipt: MaintenanceReceipt) {
  const a = inspect(before), b = inspect(after);
  const initial = before.inventory;
  const reg = before.consumption.waterTurnover!;
  check(request.boundary.phase === 'ready' && request.boundary.tick === request.boundary.completedTick &&
    Number.isSafeInteger(request.boundary.tick) && request.boundary.tick >= 0 &&
    (before.cursor.lastTick === null || request.boundary.tick > before.cursor.lastTick) &&
    request.boundary.expectedInventoryRevision === initial.revision, 'invalid requested boundary');
  check(receipt.version === 1 && receipt.tick === request.boundary.tick &&
    receipt.revisionBefore === initial.revision && equal(receipt.cursorBefore,before.cursor), 'receipt header');
  for (const n of [request.maxOwners,request.maxPairs,request.maxPairsPerOwner])
    check(Number.isSafeInteger(n) && n > 0 && n <= 256, 'invalid budget');
  check(request.maxPairsPerOwner <= request.maxPairs, 'invalid owner pair budget');
  const owners = [...request.eligibleOwners].sort();
  check(new Set(owners).size === owners.length && owners.every(o=>reg.wasteOwners.includes(o)), 'eligibility');
  const protectedIds = new Set(request.protectedSampleIds);
  const samples = new Map(initial.samples.map(s=>[s.sampleId,s]));
  check(protectedIds.size === request.protectedSampleIds.length &&
    [...protectedIds].every(id=>samples.has(id)), 'invalid protections');
  const ordered = before.cursor.lastOwnerId === null ? owners :
    [...owners.filter(o=>o>before.cursor.lastOwnerId!),...owners.filter(o=>o<=before.cursor.lastOwnerId!)];
  let revision = initial.revision, cursor = initial.nextSampleId, pairs = 0, commits = 0;
  let lastOwner = before.cursor.lastOwnerId, failed = false;
  const retired: number[] = [], created: number[] = [];
  check(receipt.attempts.length <= Math.min(request.maxOwners,owners.length), 'owner budget exceeded');
  for (let i=0;i<receipt.attempts.length;i++) {
    const attempt = receipt.attempts[i]!, owner = ordered[i]!;
    const budget = Math.min(request.maxPairsPerOwner,request.maxPairs-pairs);
    check(!failed && budget > 0 && attempt.ownerId === owner && attempt.pairBudget === budget &&
      attempt.revisionBefore === revision, 'schedule or budget mismatch');
    lastOwner = owner;
    if (attempt.status === 'failed') {
      check(attempt.failure === 'combine-rejected' && attempt.consolidation === null &&
        attempt.revisionAfter === revision, 'failed attempt changed revision or claimed commit');
      failed = true; continue;
    }
    const r = attempt.consolidation;
    check(r && attempt.failure === null && r.ownerId === owner && r.previousRevision === revision, 'batch header');
    // Full independent scan. Since one batch per owner, all chosen sources
    // are disjoint original live records, never outputs from this phase.
    const eligible = [...samples.values()].filter(s=>s.ownerId===owner&&!protectedIds.has(s.sampleId))
      .sort((x,y)=>x.sampleId-y.sampleId);
    const used = new Set<number>();
    const expected: [PersistentSample,PersistentSample][] = [];
    for (let j=0;j<eligible.length&&expected.length<budget;j++) {
      const s=eligible[j]!;
      const first=eligible.slice(0,j).find(x=>!used.has(x.sampleId)&&compatible(x,s));
      if (first) { used.add(first.sampleId);used.add(s.sampleId);expected.push([first,s]); }
    }
    check(r.lineage.length===expected.length &&
      attempt.status===(expected.length?'committed':'noop'), 'pair selection or no-op mismatch');
    const batchRetired:number[] = [], batchCreated:number[] = [];
    for(let j=0;j<expected.length;j++){
      const [x,y]=expected[j]!, line=r.lineage[j]!;
      check(equal(line.sourceIds,[x.sampleId,y.sampleId]) && equal(line.sourceMassKg,[x.massKg,y.massKg]) &&
        line.resultId===cursor && line.ownerId===owner && line.materialId==='water' && line.phase==='liquid' &&
        line.temperatureC===x.temperatureC && line.resultMassKg===x.massKg+y.massKg &&
        Number.isSafeInteger(line.resultMassKg*1024) && Number.isSafeInteger(cursor+1), 'lineage or exact grid mass');
      const result={...x,sampleId:cursor,massKg:x.massKg+y.massKg};
      const e=energy(x)+energy(y), e2=energy(result);
      check(Number.isFinite(e)&&Number.isFinite(e2)&&Math.abs(e-e2)<=Math.max(8*Number.MIN_VALUE,16*Number.EPSILON*Math.max(e,e2)),
        'pair sensible energy');
      samples.delete(x.sampleId);samples.delete(y.sampleId);samples.set(cursor,result);
      batchRetired.push(x.sampleId,y.sampleId);batchCreated.push(cursor++);
    }
    pairs+=expected.length;
    if(expected.length){commits++;revision++;}
    check(equal(r.retiredIds,batchRetired)&&equal(r.createdIds,batchCreated)&&r.revision===revision&&
      attempt.revisionAfter===revision,'batch ID/revision accounting');
    retired.push(...batchRetired);created.push(...batchCreated);
  }
  check(failed || pairs===request.maxPairs || receipt.attempts.length===Math.min(request.maxOwners,owners.length),
    'premature scheduling stop');
  const status=failed?(commits?'partial-failure':'failed'):commits?'committed':'noop';
  const next={version:1,lastTick:request.boundary.tick,lastOwnerId:lastOwner};
  check(receipt.status===status && receipt.combinations===pairs && equal(receipt.retiredIds,retired)&&
    equal(receipt.createdIds,created)&&receipt.revisionAfter===revision&&equal(receipt.cursorAfter,next)&&
    equal(after.cursor,next),'phase receipt/cursor mismatch');
  check(after.inventory.revision===revision&&after.inventory.nextSampleId===cursor&&
    after.inventory.samples.length===initial.samples.length-pairs&&after.inventory.samples.length===samples.size&&
    after.inventory.samples.every(s=>{const x=samples.get(s.sampleId);return !!x&&same(s,x);}), 'actual inventory reconstruction mismatch');
  check(equal(after.consumption,{...before.consumption,inventoryRevision:revision}),
    'physiology, drinking/feeding sequence, turnover or registry changed');
  for(const [id,m] of a.mass)
    check(Math.abs((b.mass.get(id)??0)-m)<=1e-12*Math.abs(m),'per-material mass');
  check(a.mass.size===b.mass.size&&[...new Set([...a.wasteUnits.keys(),...b.wasteUnits.keys()])]
    .every(id=>(a.wasteUnits.get(id)??0n)===(b.wasteUnits.get(id)??0n)), 'exact waste mass');
  const energyErrorJ=b.energy-a.energy;
  check(Math.abs(energyErrorJ)<=1e-12*Math.max(a.energy,b.energy),'global sensible energy');
  return Object.freeze({combinations:pairs,committedBatches:commits,retiredCount:retired.length,createdCount:created.length,
    sampleDelta:-pairs,revisionDelta:commits,energyErrorJ,status});
}
