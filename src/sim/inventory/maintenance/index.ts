/** Explicit controller-only maintenance. No World registration or automatic scheduling. */
import { PhysicalInventory } from '../index.js';
import type { SampleId } from '../index.js';
import { PhysicalConsumption } from '../../biology/consumption/index.js';
import type { WasteWaterOwnerId } from '../../biology/consumption/index.js';
import { consolidateSamples, MAX_CONSOLIDATION_PAIRS } from '../consolidation/index.js';
import type { ConsolidationReceipt } from '../consolidation/index.js';

export const MAX_MAINTENANCE_OWNERS = 256;
export const MAX_MAINTENANCE_PAIRS = MAX_CONSOLIDATION_PAIRS;

/** Caller certifies these are the same live authorities, not merely equal
 * revisions or independently restored copies. No public reference identity
 * accessor exists on PhysicalConsumption. */
export interface MaintenanceAuthorities {
  readonly inventory: PhysicalInventory;
  readonly consumption: PhysicalConsumption;
  readonly trustedPairedAuthority: true;
}
export interface MaintenanceCursor {
  readonly version: 1;
  readonly lastTick: number | null;
  readonly lastOwnerId: WasteWaterOwnerId | null;
}
export interface MaintenanceRequest {
  readonly boundary: {
    readonly phase: 'ready';
    readonly tick: number;
    readonly completedTick: number;
    readonly expectedInventoryRevision: number;
  };
  /** Controller-certified isolated, registered, retained waste owners only. */
  readonly eligibleOwners: readonly WasteWaterOwnerId[];
  /** Complete current live reservation/provenance exclusions. Empty is an
   * explicit certification, not discovery of reservations by this module. */
  readonly protectedSampleIds: readonly SampleId[];
  readonly maxOwners: number;
  readonly maxPairs: number;
  readonly maxPairsPerOwner: number;
}
export interface MaintenanceAttempt {
  readonly ownerId: WasteWaterOwnerId;
  readonly pairBudget: number;
  readonly status: 'committed' | 'noop' | 'failed';
  readonly revisionBefore: number;
  readonly revisionAfter: number;
  readonly consolidation: ConsolidationReceipt | null;
  readonly failure: 'combine-rejected' | null;
}
export interface MaintenanceReceipt {
  readonly version: 1;
  readonly tick: number;
  readonly status: 'committed' | 'noop' | 'failed' | 'partial-failure';
  readonly revisionBefore: number;
  readonly revisionAfter: number;
  readonly cursorBefore: MaintenanceCursor;
  readonly cursorAfter: MaintenanceCursor;
  readonly attempts: readonly MaintenanceAttempt[];
  readonly combinations: number;
  readonly retiredIds: readonly SampleId[];
  readonly createdIds: readonly SampleId[];
}

function bounded(n: number, max: number, label: string): void {
  if (!Number.isSafeInteger(n) || n < 1 || n > max) throw new RangeError('Invalid ' + label);
}
function tick(n: number): void {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError('Invalid completed tick');
}
function wasteId(id: unknown): id is WasteWaterOwnerId {
  if (typeof id !== 'string' || !/^waste-water:[1-9][0-9]*$/.test(id)) return false;
  const n = Number(id.slice(12));
  return Number.isSafeInteger(n) && n > 0 && id === 'waste-water:' + n;
}
function cursorCopy(s: MaintenanceCursor): MaintenanceCursor {
  if (!s || s.version !== 1) throw new TypeError('Invalid maintenance cursor');
  if (s.lastTick !== null) tick(s.lastTick);
  if (s.lastOwnerId !== null && (!wasteId(s.lastOwnerId) || s.lastTick === null))
    throw new RangeError('Invalid maintenance owner cursor');
  return Object.freeze({ version: 1, lastTick: s.lastTick, lastOwnerId: s.lastOwnerId });
}
function checkPair(a: MaintenanceAuthorities): void {
  if (!a || a.trustedPairedAuthority !== true ||
      !(a.inventory instanceof PhysicalInventory) || !(a.consumption instanceof PhysicalConsumption))
    throw new TypeError('Expected trusted paired live authorities');
}

/** Persist snapshot() alongside the paired inventory/consumption and logical
 * controller time. Exactly one scheduler authority per lifecycle; resetting
 * or duplicating it is not replay protection. State is O(1). */
export class WasteMaintenance {
  readonly #inventory: PhysicalInventory;
  readonly #consumption: PhysicalConsumption;
  #cursor: MaintenanceCursor;
  private constructor(a: MaintenanceAuthorities, state: MaintenanceCursor) {
    checkPair(a);
    this.#inventory = a.inventory;
    this.#consumption = a.consumption;
    this.#cursor = cursorCopy(state);
  }
  static initialize(a: MaintenanceAuthorities): WasteMaintenance {
    return new WasteMaintenance(a, { version: 1, lastTick: null, lastOwnerId: null });
  }
  static restore(a: MaintenanceAuthorities, state: MaintenanceCursor): WasteMaintenance {
    return new WasteMaintenance(a, state);
  }
  snapshot(): MaintenanceCursor { return this.#cursor; }

  /** Preflight rejection throws without mutation (including scheduler state).
   * Once accepted, this boundary is consumed, even for no-op or failed
   * attempts. A failed owner batch is atomic, earlier commits are not undone;
   * stop on failure and return the ordered prefix and failed attempt.
   * No callbacks or user-supplied planner, and no interleaved operations. */
  run(request: MaintenanceRequest): MaintenanceReceipt {
    const inventory = this.#inventory, consumption = this.#consumption;
    const before = this.#cursor;
    if (!request || !request.boundary) throw new TypeError('Expected maintenance request/boundary');
    const { boundary, maxOwners, maxPairs, maxPairsPerOwner } = request;
    tick(boundary.tick);
    if (boundary.phase !== 'ready' || boundary.completedTick !== boundary.tick)
      throw new RangeError('Expected completed ready tick');
    if (before.lastTick !== null && boundary.tick <= before.lastTick)
      throw new RangeError('Replayed or out-of-order maintenance tick');
    if (!Number.isSafeInteger(boundary.expectedInventoryRevision) ||
        boundary.expectedInventoryRevision !== inventory.revision)
      throw new RangeError('Stale inventory revision');
    bounded(maxOwners, MAX_MAINTENANCE_OWNERS, 'owner budget');
    bounded(maxPairs, MAX_MAINTENANCE_PAIRS, 'combination budget');
    bounded(maxPairsPerOwner, maxPairs, 'per-owner budget');
    if (!Array.isArray(request.eligibleOwners) || !Array.isArray(request.protectedSampleIds))
      throw new TypeError('Explicit eligible owners and protected sample IDs required');

    // Validate actual registered consumption state including nutrition, not
    // merely a namespace. This snapshot scans registered reservoirs; the
    // owner/combination caps bound attempted work, not validation/discovery.
    const state = consumption.snapshot();
    if (state.inventoryRevision !== inventory.revision || !state.waterTurnover)
      throw new RangeError('Unpaired revision or disabled turnover');
    const registered = new Set(state.waterTurnover.wasteOwners);
    const owners = [...request.eligibleOwners];
    if (new Set(owners).size !== owners.length) throw new RangeError('Duplicate eligible owner');
    for (const id of owners) {
      if (!wasteId(id) || !registered.has(id)) throw new RangeError('Unregistered waste owner');
      // Check the supplied inventory's actual eligible contents and exact grid
      // balance against the consumption authority as an extra mismatch guard.
      let units = 0;
      for (const s of inventory.forOwner(id)) {
        const q = s.massKg * 1024;
        if (s.materialId !== 'water' || s.phase !== 'liquid' ||
            !Number.isSafeInteger(q) || q <= 0 || q > Number.MAX_SAFE_INTEGER - units)
          throw new RangeError('Incompatible waste holdings');
        units += q;
      }
      if (units / 1024 !== consumption.wasteMassKg(id))
        throw new RangeError('Waste balance mismatch between paired authorities');
    }
    owners.sort(); // locale-independent canonical lexical order
    const protectedIds = [...request.protectedSampleIds];
    if (new Set(protectedIds).size !== protectedIds.length)
      throw new RangeError('Duplicate protected sample ID');
    for (const id of protectedIds) {
      if (!Number.isSafeInteger(id) || id <= 0 || !inventory.get(id))
        throw new RangeError('Invalid or retired protected sample ID');
    }
    const startRevision = inventory.revision;
    if (startRevision !== boundary.expectedInventoryRevision) throw new RangeError('Stale inventory revision');
    const first = before.lastOwnerId === null ? 0 : owners.findIndex(id => id > before.lastOwnerId!);
    const start = first < 0 ? 0 : first;
    const attempts: MaintenanceAttempt[] = [], retired: SampleId[] = [], created: SampleId[] = [];
    let lastOwner = before.lastOwnerId, combinations = 0, failed = false;
    for (let i = 0; i < Math.min(maxOwners, owners.length) && combinations < maxPairs; i++) {
      const ownerId = owners[(start + i) % owners.length]!;
      const pairBudget = Math.min(maxPairsPerOwner, maxPairs - combinations);
      const revisionBefore = inventory.revision;
      lastOwner = ownerId;
      let result: ConsolidationReceipt;
      try {
        result = consolidateSamples(inventory, revisionBefore, {
          ownerId, maxPairs: pairBudget, excludedSampleIds: protectedIds,
        });
      } catch (error) {
        // Under the existing synchronous transaction contract, a thrown
        // combine has not published state. Unexpected errors are reported
        // with the same fail-stop semantics, never swallowed as a no-op.
        failed = true;
        attempts.push(Object.freeze({ ownerId, pairBudget, status: 'failed',
          revisionBefore, revisionAfter: inventory.revision, consolidation: null,
          failure: 'combine-rejected' }));
        break;
      }
      combinations += result.lineage.length;
      retired.push(...result.retiredIds);
      created.push(...result.createdIds);
      attempts.push(Object.freeze({ ownerId, pairBudget, status: result.lineage.length ? 'committed' : 'noop',
        revisionBefore, revisionAfter: result.revision, consolidation: result, failure: null }));
    }
    this.#cursor = Object.freeze({ version: 1, lastTick: boundary.tick, lastOwnerId: lastOwner });
    return Object.freeze({ version: 1, tick: boundary.tick,
      status: failed ? (combinations ? 'partial-failure' : 'failed') : combinations ? 'committed' : 'noop',
      revisionBefore: startRevision, revisionAfter: inventory.revision,
      cursorBefore: before, cursorAfter: this.#cursor, attempts: Object.freeze(attempts),
      combinations, retiredIds: Object.freeze(retired), createdIds: Object.freeze(created) });
  }
}
