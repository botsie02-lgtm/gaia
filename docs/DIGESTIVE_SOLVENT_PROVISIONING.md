# Actual digestive solvent provisioning — Specialist Sprint 010

Based on bab2e30, with Sprint 009 fine solvent transport, solution planning,
reference oxidation and World waste maintenance merged. Explicit independent
invocation only. This extends PHYSICAL_CONSUMPTION.md and
FINE_RESOLUTION_COMPARTMENT_TRANSPORT.md; it does not activate metabolism
in World or change existing disabled-mode consumption semantics.

## Authority, owner registration and capacity

PhysicalInventory is the only matter authority. PhysicalConsumption owns
the existing physiology, drink/feed sequences and turnover cursor, and now
optionally owns provisioning permission, capacity policy and interval cursor.
A sixth optional initialize argument is a list of
SolventProvisioningRegistration records for existing nutrition-eligible
individuals. No default registration, automatic provisioning or new material.
The registration fixes, per individual:

- digestiveCapacityNg and absorbedCapacityNg: finite pure-water capacities
  for metabolism-digestive-solvent:<agentId> and
  metabolism-absorbed-nutrients:<agentId>, using existing compartment IDs.
- totalWaterCapacityNg: combined retained water cap for the preceding two
  owners and body-water:<agentId>. The existing body reservoir capacity
  and each solvent capacity must individually fit the total cap; the sum
  of configured capacities may exceed it. This permits useful partitioning
  without assuming independent extra biological water capacity.
- rateNgPerHour: explicit permission and maximum rate for one direction,
  body-water -> digestive-solvent. Zero permits completed no-op only.

All new capacities and rates use the bounded canonical nanogram convention
(2^50 ng maximum). The existing body capacity must be representable in that
range to opt in. Actual body samples still satisfy the existing per-sample
1/1024 kg validation. Both solvent pools contain only actual pure liquid
water, canonically encoded in kg. No registration seeds samples. The
absorbed-nutrients owner is a solvent-only compartment, not dissolved food.
Waste, resource cargo, food, gases and environmental owners are not eligible
for this operation. Owner IDs are derived from the existing positive safe
agent ID; no arbitrary destination or cross-individual permission. Existing
nutrition eligibility is mandatory. No new proof of anatomical or
environmental accessibility is implied.

The original body-water cap continues to apply to drinking. For an opted-in
individual, the drink operation additionally derives all three actual owner
balances and rejects a dose that would exceed the total cap. Internal
provisioning or subsequent solvent transport never increases the total
amount of retained water or creates drinking headroom under this total cap.
Water turnover removes actual body water to registered waste, reducing the
combined retained total. Legacy waste is excluded from retained water and
cannot automatically replenish any reservoir. Only actual incoming drinking
increases total water through this interface. No automatic recycling.

This is a provisional water-only accounting bound, not physiological body
composition, volume, hydration or a real safe consumption quantity. Water
incorporated in future solutions, metabolic products or other compartments
must be counted exactly once under a coordinated broader policy. Capacities
are fixed at registration; no live resize/migration. All totals are derived
from authoritative samples (never a stored balance). The total of three
bounded integers fits safe integer arithmetic, and cap checks use no epsilon.

The existing SolventTransport remains the sole fine solvent-to-solvent
executor; it does not gain access to protected body-water. Its initialization
and restore now verify actual paired inventory object identity through
PhysicalConsumption and require exact capacity agreement with any provisioning
registration. It shares the same pure-water owner mass validator. For
individuals without provisioning, its prior independently configured capacity
contract still applies. Its existing one-authority-per-agent guard is
unchanged. No conflicting live capacity registration is possible because
PhysicalConsumption provisioning is fixed at bootstrap/restore, before
SolventTransport initialization. The two stage cursors are distinct, not
two authorities for the same route. The trusted controller must exclusively
schedule these owners, and not call raw inventory operations to bypass caps.
These checks are not hostile-code isolation or authenticated persistence.

## Invocation and committed receipt

Example: an actual body sample ID 7 containing .25 kg liquid water exists
after a committed drink. Initialize PhysicalConsumption with its existing
body/nutrition/optional turnover registrations and the sixth argument:

```ts
[{agentId:2,digestiveCapacityNg:250_000_000_000,
  absorbedCapacityNg:250_000_000_000,totalWaterCapacityNg:500_000_000_000,
  rateNgPerHour:250_000_000_000}]
```

```ts
const receipt = consumption.provisionDigestiveSolvent({
  kind:'provision-digestive-solvent',agentId:2,startMs:0,endMs:3_600_000,
  expectedInventoryRevision:inventory.revision,
  selections:[{sampleId:7,massKg:.125}],
});
```

Select actual stable sample IDs with positive kg amounts on the exact
legacy grid. Each selected sample must belong to that individual's actual
body-water owner. All remaining body samples continue to be validated
against the legacy grid, not merely their sum. No ng-rounding or bypass.
Select at most 64 distinct IDs per interval, canonical ascending order.
Check current source, destination, total cap, grid, revision, and exact
rate budget before committing. All-or-nothing; no automatic partial
fulfillment or substitution. Whole samples retain ID, partial grid splits
retain original ID on remainder and allocate a new child ID. Reuse the
existing inventory transaction and Sprint 009 split representability
preflight. Selected grid masses and remainders in the accepted bounded
range have exact binary kg encodings and canonical ng equivalents. No
temperature averaging, reaction, deletion, heat exchange or energy credit.
The same actual transferred sample is now held in digestive-solvent,
not simultaneously counted in body-water. Subsequent fine-resolution
transport can split the new solvent sample at the supported ng resolution
without putting off-grid matter back into the body.

A positive successful interval increments inventory revision once and
returns the actual InventoryReceipt plus ordered movement lineage,
before/remaining kg, material, phase, temperature, aggregate kg/ng,
after-balances and interval boundaries. No separate receipt application.
No physiology or sequence update occurs: drink/feed cursor and body
state retain identical objects, and turnover state remains unchanged.
There is no synthetic hunger/thirst relief or elapsed biology call.
Failure leaves all physical and biological records, allocation cursor,
revision and provisioning cursor unchanged. Existing inventory thermal
conservation tolerances apply; exact decoded ng per-material totals are
conserved for accepted grid and fine solvent moves, not arbitrary exact
thermodynamics.

## Modeled interval and turnover boundary

The per-individual throughMs starts at zero. Require contiguous positive
modeled integer milliseconds and the current actual inventory revision.
Use BigInt movedNg * 3600000 <= rateNgPerHour * durationMs; no rate debt,
fractional carry or implicit motion. Empty selection explicitly completes
a no-op (zero mass, null inventoryReceipt, unchanged inventory revision).
The cursor advances only on successful transaction or completed no-op.
Overlap, replay, gaps and stale revisions reject. A failed request can
retry its original boundary against a fresh revision; do not relabel a
committed request. The caller owns modeled origin and scheduling.
Provisioning and fine solvent transport each have a stage-specific
interval cursor; a later fine transport may use its own first interval
after provisioning. These are not proof of two elapsed physiological
intervals. Future World must define stage order (e.g. resolved drinking,
provisioning, fine transport, turnover, elapsed biology once) and a
single trusted scheduler with completed-stage markers. No World changes.

Existing turnover permits nonzero fractional carry only while body-water
remains positive. Provisioning rejects a full drain when carry is
nonzero, rather than silently reset or transfer that carry. Partial
withdrawal preserving a positive grid sample retains the exact turnover
state. Normal turnover may subsequently consume the remaining water and
clear carry according to its existing rules. Provisioning cannot spend
the turnover cursor or free an interval twice. The selected explicit
ordering changes which actual water is available to turnover, so the
future controller must authorize its chosen phase order. No additional
physiology time or relief accompanies provisioning.

## Persistence and compatibility

ConsumptionSnapshot version 1 adds optional solventProvisioning:
{version:1, individuals:[configuration, throughMs]} only when enabled.
Sorted immutable records; no duplicated masses, energy or physiology.
Disabled existing snapshots have their exact prior structure. Restore
validates matching inventory revision, individual/nutrition eligibility,
configuration, owner holdings, total cap and nonnegative safe time.
Keep actual inventory, consumption and optional SolventTransport
snapshots together at a quiescent boundary. Restore inventory then
consumption then transport, with matching capacities and revisions.
Do not strip the optional field or restore enabled saves in pre-provisioning
software. Trusted saves are not authenticated; this is synchronous
in-process rollback, not crash-safe persistence or a global tick commit.
No automatic conversion of legacy saves; enabling the new registration
requires an explicit scenario/bootstrap policy. Existing ingestion and
turnover amounts/receipts and disabled-mode behavior remain unchanged.

## Deterministic actual demonstration

Tests use finite actual samples: .375 kg potable water at 15 C, .25 kg
crystalline sucrose at 25 C. Body cap .5 kg, both solvent caps .25 kg,
combined cap .5 kg, provisioning/fine route rate .25 kg/hour, turnover
.125 kg/hour. Each explicit transport interval is one hour. Expected
trace (feeding also commits .125 kg sucrose between first drink and first
provision, without changing water):

| Stage | Source kg | Body kg | Digestive solvent kg | Absorbed solvent kg | Waste kg |
|---|---:|---:|---:|---:|---:|
| Drink 1 | .125 | .25 | 0 | 0 | 0 |
| Provision 1 | .125 | .125 | .125 | 0 | 0 |
| Fine transport | .125 | .125 | .124981985 | .000018015 | 0 |
| Turnover | .125 | 0 | .124981985 | .000018015 | .125 |
| Drink 2 | 0 | .125 | .124981985 | .000018015 | .125 |
| Provision 2 | 0 | 0 | .249981985 | .000018015 | .125 |
| Empty turnover and no-op provision | 0 | 0 | .249981985 | .000018015 | .125 |

Third drink rejects for exhausted finite stock, and provisioning from
emptied body rejects (no implicit water). Fine transport does not alter
body water. Test independently enumerates actual sample masses by material
as integer ng and compensated sensible energy, compares deterministic
paired snapshots and emits GAIA_DIGESTIVE_SOLVENT_PROVISIONING with
observed adjacent balances and maximum aggregate energy discrepancy.
Additional tests cover whole/partial IDs, actual ownership and grid,
rate and capacity, total cap despite internal transfers, genuine late
split allocation rollback, stale/gap/replay, no-op, turnover carry,
multiple individuals, mismatched inventory and capacities, invalid
registrations/restore and legacy disabled shape. Run npm test or compile
with npx tsc -p tsconfig.sim.json and run
node --test tests/digestive-solvent-provisioning.test.mjs.

## Integration gates

SOLUTION_DISSOLUTION_PHYSICS.md now provides a bounded mass/energy
planner for pure sucrose and liquid water. Provisioning is actual solvent
supply, not solution formation. A future authorized Chemistry transaction
must select actual crystal and solvent IDs, rederive quantities, temperature,
saturation and permitted energy budget, create a single authoritative
composite solution representation with its solvent and solute accounted
once, and preserve stable remainders and capacity. The energy-supported
dissolution domain is deliberately narrow; do not extrapolate it to
concentrated solutions or assume reference enthalpy equals available work.
Only actual committed crystal removal restores the existing digestive-food
capacity, not this transport. Initially retain grid-aligned crystal
remainders or coordinate a future migration. No arbitrary off-grid body,
food or waste samples. No implicit dissolution, hydrolysis, metabolic
energy, oxygen replenishment or nutrient absorption. Further solution
transport, product removal and storage require explicit material/phase
models and registered finite destinations. A broader water capacity must
include solvent embedded in solution and product water without double
counting. Physics/chemistry own actual coupled energy and transformation
execution; QA must extend adjacent-boundary audits for these owner roles,
fine quantities and legacy replay invariants. World must schedule
explicitly, record committed receipts only and preserve fail-stop tick
completion. Existing auditors are not sufficient evidence for this
new boundary. No changes to Physics, World, inventory internals, chemical
execution, or existing tests.

## Sprint 010 finalisation and audit scope

The common test fixture supplies all four required biological scores
(hunger .75, thirst .75, fatigue .25, condition .875). Passing a partial
object to createBiologicalState is invalid; production validation is
unchanged. The new fixture explicitly tests unchanged legacy physiology
through provisioning and transport.

The merged ATOMIC_SUCROSE_DISSOLUTION.md experiment uses a quarantined
version-2 inventory mode, separate solution:* owners and a local direct
calorimetric heat convention (+6140 J/mol). Legacy get/forOwner/snapshot/
transact reject that mode. Provisioning continues to use the normal
version-1 physical inventory only. No isolated experiment inventory is
connected to a biological authority and no dissolution is invoked.
CONSISTENT_SOLUTION_THERMOCHEMISTRY.md proposes a distinct candidate
+5850 J/mol dilute reference; neither this candidate nor the existing
+2060 J/mol formation difference is interchangeable with the isolated
experiment. Mixed-sugar finite hydrolysis energy remains unsupported.
Provisioned solvent is still pure liquid water, not a solution.

Legacy consumption and nutrition boundary observers could otherwise
accept the new registry or categorize solvent owners as unrelated
holdings while applying only the original body-water capacity rule.
They now fail closed on the presence of solventProvisioning, even an
empty enabled registry. Turnover and integrated feeding observers inherit
this rejection through their existing boundary checks. No reconstruction
algorithm, tolerance, legacy report or supported configuration changes.
Provisioning-specific conservation tests remain independent of those
observers. The isolated inventory already rejects legacy snapshots
before the auditors can see partial matter records. A future dedicated
biological solution/transport auditor must include all actual solvent
components, combined water capacity and committed stage lineage.
