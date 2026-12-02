# Digestive solvent scheduling — Specialist Sprint 011

Independent, opt-in scheduling over the existing actual provisioning
authority. No World activation, dissolution, chemistry, nutrient
absorption, metabolic energy credit or new physiology. Read
DIGESTIVE_SOLVENT_PROVISIONING.md, DIGESTIVE_METABOLIC_COMPARTMENTS.md,
FINE_RESOLUTION_COMPARTMENT_TRANSPORT.md, PHYSICAL_WATER_TURNOVER.md,
PHYSICAL_NUTRITION.md, WORLD_FEEDING.md and WORLD_WASTE_MAINTENANCE.md.

## Policy and authoritative boundary

PhysicalInventory remains the only matter store. PhysicalConsumption
remains the single physiology, ingestion, turnover and provisioning
authority. The new module solvent-scheduling.ts reads the paired live
inventory and authority, validates their exact object pairing and existing
registration/capacity constraints, and constructs a normal
SolventProvisioningRequest. It does not execute split or transfer itself.
The only mutation is delegated to provisionDigestiveSolvent. Its existing
throughMs is the scheduling cursor; no competing scheduling counter,
duplicate stock, receipt journal or separate rate carry is introduced.

The caller explicitly selects a version-1 policy:
- agentId: registered provisioning-eligible individual.
- solventToFoodPermille: integer 0..10000, desired pure solvent/retained
  crystalline food mass ratio in thousandths. Zero disables positive
  demand; a ratio of 1000 means equal target masses.
- maxTargetNg: finite upper bound on desired pure digestive solvent,
  using the existing 2^50 ng limit.
- bodyReserveQuanta: nonnegative exact legacy quanta to retain when
  available (bounded by the fine transport range).
- maxSelections: integer 1..64, maximum source fragments selected per
  interval, never larger than the existing executor's budget.

No default policy or scientifically validated physiological parameters
are supplied. The ratio is a conservative scenario rule, not solubility,
gastric capacity, actual hydration, water need, enzyme kinetics or a
chemical reagent ratio. At zero food, target is zero and existing solvent
remains physically held; no dumping or implicit recycling. The target
uses actual retained crystalline sucrose mass, not hunger, thirst, other
physiology, dietary energy or remembered food availability. Digestive
solvent is the actual pure water in its designated owner; absorbed
solvent is distinct and does not satisfy that target. Both are counted
once in total retained-water capacity. Body reserve is a mass floor,
not a hydration score and not a guarantee against later turnover.
No relief or nutrition/energy credit follows any scheduled operation.

## Deterministic selection and numerical rules

Let Q=976562500 ng (1/1024 kg), and F be actual retained food quanta.
Compute in BigInt target = min(floor(F*Q*ratio/1000), configured target
cap, registered digestive capacity). Food mass need not fit the fine
water range; use its exact safe legacy quanta and clamp before converting
to numeric target. Read actual body, digestive and absorbed balances
using the existing aggregate cap validation. Internal movement cannot
change the sum or free aggregate drinking headroom.

Demand quanta=floor(max(0,target-current digestive ng)/Q). Destination
quanta=floor(free digestive ng/Q). Available source quanta=max(0,actual
body quanta-effective reserve), where effective reserve is the larger
of configured reserve and one quantum if turnover carry is nonzero.
Rate quanta=floor(registered rateNgPerHour*durationMs/(3600000*Q));
BigInt products prevent overflow, reported budget is capped at the
maximum representable transport quanta. Select the minimum of these
four bounds. Never round demand, destination capacity or rate upward.
Sub-grid deficit is a completed no-op; no fractional provisioning
credit or unmet debt accumulates. This is a deliberate choice: very
short ticks at low rates may never grant one grid quantum. Future
controllers must choose suitable intervals/rates or explicitly design
a rate-carry extension without changing turnover semantics.

Visit the indexed body-water owner in ascending stable sample ID order,
select whole samples until the remaining budget requires one partial
grid split, stop at maxSelections. No substitution with other owners,
no search for a larger later sample, no opportunistic consolidation.
The selected proposal is bounded (<=64 entries), not a constant-time
claim: the existing authority validates all indexed holdings and its
owner view materializes samples; costs depend on compartment
fragmentation. No global inventory snapshot is needed by the planner.
The optional findWaterTurnover accessor only returns the existing frozen
registration or undefined; no new mutable state. Invalid registered
stock, identity, pairing or revision fails closed. The executor
rechecks its own full physical transaction invariants and alone
allocates child IDs and commits matter.

## Invocation and lifecycle ordering

Use createDigestiveSolventPolicy to validate/freeze an explicit policy.
planDigestiveSolventInterval(inventory,consumption,policy,interval) is
read-only and deterministic. Its proposal records actual before balances,
food mass, target, pending carry, effective reserve, the four bounds,
limiting factors, selected request and planned mass. Limiting labels
describe ties at the pre-selection bound; selection-budget can further
reduce actual amount. It is neither a reservation nor a physical
receipt. The public scheduling function re-plans at the current
boundary and passes the request directly to the existing executor:

```ts
const policy = createDigestiveSolventPolicy({
  version:1, agentId:2, solventToFoodPermille:1000,
  maxTargetNg:250_000_000_000, bodyReserveQuanta:64, maxSelections:64,
});
const result = scheduleDigestiveSolventInterval(inventory, consumption,
  policy, {startMs:0,endMs:3_600_000,expectedInventoryRevision:inventory.revision});
```

Example assumes the individual is explicitly registered for provisioning
and any registered turnover has completed through 3600000 ms. Start
must equal provisioning throughMs; end must be strictly greater; both
safe modeled integer ms. Request revision must match current inventory,
including no-op intervals. When turnover is registered, its throughMs
must equal this end exactly: reject missing/lagging or ahead turnover.
This deliberately prioritizes actual turnover over competing
provisioning. It does not advance turnover itself. The caller supplies
resolved drinking/feeding actions before turnover; the scheduler cannot
authenticate that action timing. If turnover has nonzero carry, retain
at least one body quantum to preserve the existing backed-carry
invariant. No modification of loss state, hunger, thirst, fatigue,
condition, drinking/feeding sequences or elapsed physiology.

Recommended future explicit World order, subject to Architecture:
resolve actions (including physical drink/feed and their once-only
relief); commit actual turnover; invoke scheduler using fresh revision;
invoke authorized fine solvent transport using its separate stage
cursor; once-only elapsed biological progression/feedback and thermal
processing in existing authorized order; mark completed tick; only
then eligible waste maintenance. No maintenance of body, digestive
or solvent owners. Provisioning does not occur during direct action
execution or background maintenance. Fine transport is independent
and may change the next interval's solvent demand; scheduler does not
invoke it. Stage ordering is a boundary approximation, not continuous
biological processing. No World code changed.

Positive receipts and explicit no-ops advance the same existing
provisioning cursor exactly once. Positive movement commits one
inventory revision; no-op changes only cursor. Failure leaves the
provisioning boundary unchanged, including staged allocator failure;
prior already committed turnover/actions remain committed. A future
World must persist completed-stage markers and fail-stop on a partial
tick, never re-run previously committed drinking, turnover or relief.
Do not use two hypothetical/actual cursors for this route. Persist
policy as detached versioned caller configuration alongside the
paired inventory and consumption snapshots and optional fine transport
snapshot, at quiescent boundary. Policy is not mutable scheduler
state; caller must restore the same policy for deterministic continuation.
No authenticated history or crash-safe global transaction is implied.
No automatic registration or save migration. Legacy consumption without
provisioning remains unchanged and rejects scheduling. Existing audit
guards continue rejecting provisioning-enabled boundaries; QA needs a
dedicated actual adjacent-boundary transport/scheduler audit, including
committed prefix and maintenance compatibility.

## Demonstration and tests

Tests use complete valid biological initialization (hunger .75, thirst
.75, fatigue .25, condition .875), finite .375 kg potable water at 15 C,
.25 kg sucrose source at 25 C, actual feed of .125 kg, body capacity
.5 kg, each solvent capacity .25 kg and combined cap .5 kg.
Policy ratio 1000, target cap .25 kg, reserve .0625 kg (64 quanta),
rate .0625 kg/hour and actual turnover .0625 kg/hour. Four one-hour
intervals after drinking .25 kg before first and .125 kg before second.
First interval fine transport moves 18015000 ng from actual digestive
solvent to absorbed solvent; remaining fine intervals explicitly no-op.
Restore paired snapshots after interval two. Expected ledger:

| Interval | Turnover kg | Provision kg | Body kg | Digestive solvent kg | Absorbed solvent kg | Waste kg | Potable kg |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | .0625 | .0625 | .125 | .062481985 | .000018015 | .0625 | .125 |
| 2 | .0625 | .0625 | .125 | .124981985 | .000018015 | .125 | 0 |
| 3 | .0625 | 0 | .0625 | .124981985 | .000018015 | .1875 | 0 |
| 4 | .0625 | 0 | 0 | .124981985 | .000018015 | .25 | 0 |

No later target top-up for sub-grid deficit. All water remains actual
matter, total 375000000000 ng. Repeated identical sequences and paired
restoration compare exact snapshots and receipts. Actual CI emits
GAIA_DIGESTIVE_SOLVENT_SCHEDULING with balances, revision, movements,
limits, initial/final compensated sensible energy and maximum
discrepancy. Independent sample sums compare exact decoded ng by
material and sensible energy at the existing 1e-12 relative tolerance.
Tests cover no food, no water, target already met, zero ratio/rate,
sub-grid demand/capacity, fragmentation, explicit turnover priority,
fractional carry, aggregate cap, paired identity, stale/replay,
late allocation rollback, separate agents, restoration and full
finite lifecycle. No real biological dissolution, mixed solution
energetics or automatic replenishment. Run npm test, npm run typecheck
and npm run build (the build includes the same typecheck command).

## Outstanding requirements

The isolated sucrose dissolution experiment remains separate; the
candidate thermochemical convention is not a production migration.
This scheduler may only provision pure water in ordinary version-1
inventory. Future actual solution formation must validate selected
crystal and solvent identities, energy/temperature and solubility,
maintain all component masses once and respect protected legacy grid
remainders. A future total biological water policy must count solution
solvent and product water and distinguish actual loss from transfer.
Do not grant mechanical work, ATP, heat, absorption or synthetic relief
from planned demand. No World integration or dependence on unmerged
specialists. Architecture and QA must approve event/replay and
completed-tick scheduling contracts before activation.
