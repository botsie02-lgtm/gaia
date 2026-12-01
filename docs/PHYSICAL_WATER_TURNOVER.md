# Physical body-water turnover — Specialist Sprint 004

Opt-in, headless extension to the existing PhysicalConsumption authority.
See PHYSICAL_CONSUMPTION.md for drinking and WORLD_DRINKING.md for the current
World action/tick boundary. The current World remains unchanged. The new
operation moves retained liquid water to registered waste-water ownership.
No samples are deleted, created from nothing, converted to gas, or made
potable. No physiology, chemistry or thermal solver is added.

## Registration and units

PhysicalConsumption.initialize(inventory, sourceOwners, bodyRegistrations,
turnoverOptions?) retains its existing three-argument form and adds optional:

- wasteOwners: unique canonical waste-water:<positive safe integer> IDs,
  derived with wasteWaterOwnerId(id). The caller registers actual stable
  environmental/container identities, including empty waste reservoirs.
- individuals: one WaterTurnoverRegistration per participating existing body,
  with agentId, wasteOwnerId and lossMilligramsPerHour (nonnegative safe
  integer mg per modeled hour). No default rate; zero disables physical loss
  without disabling interval accounting. Distinct individuals may share an
  explicitly registered destination or use different ones.

Waste ownership is distinct from agent cargo, body-water ownership and all
existing resource source namespaces. Waste holds only liquid water on the
existing 1/1024 kg consumption grid. A registered waste owner can have
explicit preexisting holdings; registration creates none. Waste cannot be
registered as a potable source, even when its material ID remains water.
The adapter cannot prove real entity existence or permissions, and the
privileged controller must prevent raw inventory operations from recycling,
renaming, deleting or bypassing waste/body ownership. No automatic transport
to a different waste destination, potable treatment, disposal or capacity
overflow mechanism is offered. Waste has a numerical cap of MAX_SAFE_INTEGER
mass quanta per owner (not a physical container capacity). Exceeding it
rejects the entire interval. Future physical container limits require
explicit policy.

Rates are in mg/hour (1 kg = 1,000,000 mg), elapsed time in integer modeled
milliseconds (1 hour = 3,600,000 ms), material transfers and receipt masses
in kg. E.g. 125,000 mg/hour is 0.125 kg/hour. This deliberately allows
fractional loss below the mass grid and fractional seconds down to 1 ms,
without decimal roundoff in scheduling. Noninteger, negative, nonfinite
or unsafe rates/times are rejected; no implicit rounding. The numerical
bound is not a physiologically meaningful range. The caller must choose
explicit valid scenario rates, not infer real water requirements.

## Progression and numerical contract

advanceWaterTurnover({ agentId, startMs, endMs, expectedInventoryRevision })
processes exactly one contiguous, positive interval. Each registered
individual starts at time zero (its turnover origin), with zero carry.
startMs must equal the prior throughMs; endMs must be greater, and both
are safe integers. The expected inventory revision must match the current
inventory, including for zero-movement intervals.

Each body has a separate frozen WaterTurnoverState with its registration,
throughMs and carryNumerator. Let D = 3,600,000,000,000, the product of
mg per kg and ms per hour. With q = 1/1024 kg, exact integer arithmetic is:

    demandNumerator = carryNumerator + rateMgPerHour * durationMs * 1024
    requestedWholeQuanta = floor(demandNumerator / D)
    movedQuanta = min(requestedWholeQuanta, availableBodyQuanta)
    newCarry = demandNumerator mod D, if positive body water remains
               0, otherwise

BigInt is used for intermediate products, division and remainder only;
serialized inputs and results are safe integer numbers. The carry
represents a fraction of a quantum, not physical mass in another inventory.
No loss debt accrues when water is unavailable, and no unmet demand is
charged against later drinking. Excess demand is reported by
limitedByAvailableWater (strictly greater than available water, including
fractional demand). Even an empty or zero-rate interval advances time but
does not change the inventory revision. Zero-duration intervals are rejected.

For example at 125,000 mg/hour, three 9.375-second intervals accrue one
third quantum each: the first two commit only time/carry, the third moves
one quantum (0.0009765625 kg). When water is continuously available and
there are no intervening actions, subdivisions produce the same mass loss
and remainder; allocation history and revision count can differ when
multiple actual transfers occur. Identical input interval sequences give
identical receipts and paired snapshots.

## Atomic transfer and replay

The controller validates the registered body/destination, actual contents,
capacity/numerical bounds, interval and expected revision. It uses the same
stable sample-ID planner as drinking: whole samples transfer unchanged,
and at most one final partial split retains the original ID on the remainder,
moving a newly allocated child ID. Temperature, material and phase are
preserved exactly. No mixing, heating, pressure, phase change or chemical
reaction occurs. PhysicalInventory.transact supplies the existing mass and
modeled sensible-energy checks and all-or-nothing publication.

Precompute the receipt and next progression state before committing. If
positive material moves, submit one transaction and publish the time/carry
only on success. On failure all physical records, ownership, revision, ID
cursor, physiology, drinking sequence, interval cursor and carry are unchanged.
Retry the same uncommitted start boundary, not a later boundary. An empty
movement interval does not submit an empty inventory transaction, but commits
its cursor, so it too cannot be replayed. Overlap, gaps, repeats and stale
revisions reject. Relabeling an old interval as a new contiguous interval
would represent new modeled time, not a valid retry; the World scheduler
must own time labels. This is a synchronous trusted authority, not hostile-code
isolation or crash-safe persistence.

WaterTurnoverReceipt records interval, individual, body/waste owners,
material/phase, committed kg, exact after-balances, sample movements,
inventory revision, carry and whether finite supply limited loss. It is an
audit record, not a voucher for applying additional physical or biological
effects. For a zero-movement receipt, revision is unchanged and movements
is empty. No separate mutation or replay API exists.

PhysicalConsumption.getWaterTurnover(agentId) returns the immutable timing
state; wasteMassKg(owner) derives actual holdings from the authoritative
inventory. Existing getBody, reservoirMassKg, drink and advanceIndividual
remain authoritative and compatible. Turnover never invokes advanceBiology
or applyConsumptionOutcome and never alters the body's thirst or drinking
sequence. Relief from a drink still occurs exactly once on commit;
turnover only frees actual physical capacity.

## Persistence

Persist inventory and consumption snapshots together, plus the external
simulation time origin/config. Disabled snapshots retain their original
version-1 structure byte-for-byte. Enabled snapshots add the optional
waterTurnover field, containing canonical sorted wasteOwners and individuals
with their rate, destination, throughMs and carryNumerator. Restore the
matching inventory first then PhysicalConsumption.restore; it validates
revision, owner IDs, distinct registrations, body identity, liquid-water
holdings and bounded integer fields. Carry must be below D, zero at origin
or zero rate, and zero if no retained water. No second physiology, duplicate
inventory or per-interval receipt history is stored. Do not restore an
enabled snapshot with pre-turnover software that would ignore the optional
field, or strip that field to reset the cursor. Trusted paired saves are not
authentication; same-revision snapshots are not globally unique and full
World restore is still out of scope. Do not mutate registered reservoirs
out of band or create a second authority. Time state is O(individuals)
and waste registry O(owners); indexed sample scans/sorting and fragmentation
remain dependent on actual holdings. No performance benchmark is claimed.

## Finite repeated-cycle demonstration

```ts
import { PhysicalInventory } from '../src/sim/inventory/index.js';
import { createBiologicalState } from '../src/sim/biology/index.js';
import { PhysicalConsumption } from '../src/sim/biology/consumption/index.js';

const inventory = PhysicalInventory.initialize([
  { ownerId: 'hub:1', materialId: 'water', phase: 'liquid', massKg: 1, temperatureC: 12 },
  { ownerId: 'hub:1', materialId: 'water', phase: 'liquid', massKg: 1, temperatureC: 42 },
]);
const consumption = PhysicalConsumption.initialize(inventory, ['hub:1'], [{
  agentId: 2, config: { capacityKg: 0.5, thirstReliefPerKg: 0.5 },
  physiology: createBiologicalState({ hunger: 0.1, thirst: 0.75, fatigue: 0.2, condition: 0.9 }),
}], {
  wasteOwners: ['waste-water:10'],
  individuals: [{ agentId: 2, wasteOwnerId: 'waste-water:10', lossMilligramsPerHour: 500_000 }],
});
for (let cycle = 1; cycle <= 4; cycle++) {
  consumption.drink({ kind: 'drink', materialId: 'water', phase: 'liquid',
    agentId: 2, sourceOwnerId: 'hub:1', expectedInventoryRevision: inventory.revision,
    sequence: cycle, massKg: 0.5 });
  consumption.advanceWaterTurnover({ agentId: 2, startMs: (cycle - 1) * 3_600_000,
    endMs: cycle * 3_600_000, expectedInventoryRevision: inventory.revision });
  consumption.advanceIndividual(2, 3600, { kind: 'idle', status: 'succeeded' });
}
```

Each dose fills a 0.5 kg body. The next drink while full is rejected in the
test. Each modeled hour moves all 0.5 kg to waste, allowing the next drink.
No hidden refill or waste reuse. Expected physical states after turnover:

| Cycle | Drink kg | Loss kg | Potable kg left | Body kg | Waste kg | Revision |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | .5 | .5 | 1.5 | 0 | .5 | 2 |
| 2 | .5 | .5 | 1 | 0 | 1 | 4 |
| 3 | .5 | .5 | .5 | 0 | 1.5 | 6 |
| 4 | .5 | .5 | 0 | 0 | 2 | 8 |

The fifth drink is rejected for insufficient water, not full capacity.
The test additionally keeps 2 kg unrelated wood, checks exact per-material
mass, compensated modeled sensible energy within 1e-12 relative tolerance,
actual abstract time advancement once per cycle, immutable body state during
loss, preserved drinking sequence, deterministic repeated snapshot/receipt
results, and prints GAIA_WATER_TURNOVER JSON from actual test execution.
Tests also cover partial/whole movement, distinct temperatures, fractional
carry, long subdivided intervals, depletion/no debt, zero rate, invalid
registry/time, independent individuals and shared waste, numerical extremes,
restore, duplicate/gap/overlap/stale requests and real staged split rollback
after a preceding whole transfer. Run npm test or compile the simulation
then node --test tests/physical-water-turnover.test.mjs.

## Proposed future World integration

1. Make turnover opt-in alongside existing physical drinking. Register
   stable environmental waste owners (including empty ones), location or
   container identity and authorization. Preserve water-source discovery
   semantics: waste is never a potable source. Do not seed waste/body water
   unless explicitly present in the accounted scenario.
2. Keep PhysicalConsumption the sole biological and turnover authority.
   Resolve observations/planning and agent actions as before. For each
   individual, resolve the drink (if any) first, then apply turnover once
   for the full modeled interval, then advanceIndividual once for actual
   elapsed activity. This is a boundary-order approximation: a drink at
   the interval start is available to loss during that interval; capacity
   freed at the end becomes available for the next decision. No second
   thirst progression/relief from water loss. Mandatory rest and resolved
   activity rules remain unchanged. Direct action executor calls do not
   process elapsed time or turnover. Map World tick duration to exact
   integer milliseconds explicitly and reject unsupported durations;
   use a stable origin and nonoverlapping contiguous per-body times.
3. Capture the current inventory revision after earlier stable-ID actions.
   Publish loss events only after actual commit (distinguish zero movement
   from physical loss); never reapply receipts. Treat an exception as an
   uncompleted turnover boundary, not successful progression. The existing
   World has no global transaction; design retry/checkpoint semantics before
   continuing a partly resolved tick so neither drinking, turnover nor
   elapsed physiology is duplicated. Persist paired snapshots with World
   time/origin, resolved action and appropriate completion markers.
4. Extend independent QA owner registration, physical audits and event
   assertions to include waste, body and source balances, actual movements
   and sample lineage, zero-movement intervals, exact-once cursors, finite
   stock, multiple individuals, full-to-available capacity and old modes.
   Do not weaken existing drinking-disabled audits. Revisit thermal
   scheduling and conservative consolidation only through explicit operations
   respecting identity and modeled energy; no automatic sample merging here.
5. Inspectors may show actual retained/waste kg and progress separately from
   abstract scores. Agents may use own capacity and perceived accessible
   potable resources only; no omniscient waste/stock access.

## Scientific limitations and future metabolism

Retained liquid water and waste water are accounting compartments, not
total body water or urine. The constant loss rate is a configurable
scenario approximation, not measured human physiology or a model of
kidneys, osmotic balance, sweating, respiration, excretion chemistry,
evaporation, temperature regulation or dehydration feedback. Thirst
continues to follow its existing abstract progression independently.
No nutritional properties or food eligibility are invented.

A future physiological model requires validated species-specific body
composition, compartment volumes, water and solute transport, environmental
conditions, metabolic water and actual waste composition; explicit food
identities, nutrients, digestibility, absorption, metabolism, oxygen and
other finite inputs, balanced reactions and waste products, chemical and
sensible energy with consistent references, and atomic transformation and
environmental transfer support. No realistic waste chemistry, atmospheric
water or potability treatment is implied by the liquid-water ownership label.
Existing inventory split/transfer conservation applies only to tracked
matter and modeled sensible energy, within documented numerical limits,
not total thermodynamic energy or real biological function.
