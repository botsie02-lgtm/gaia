# Fine-resolution compartment transport — Specialist Sprint 009

Independent opt-in solvent transport, based on ba5d552. See
DIGESTIVE_METABOLIC_COMPARTMENTS.md for the hypothetical stage planner,
PHYSICAL_CONSUMPTION.md, PHYSICAL_NUTRITION.md and PHYSICAL_WATER_TURNOVER.md
for the existing authoritative consumption contracts, and PHYSICAL_INVENTORY.md
and CHEMISTRY.md for the merged transaction/chemical boundaries.

## Scope and authority

SolventTransport is a privileged independently invoked adapter over one
existing PhysicalInventory and its paired PhysicalConsumption. It requires an
existing eligible individual (sucrose-digesting-omnivore-v1), and registers
exactly two dedicated same-individual owners:

| Role | Derived owner ID | Actual accepted material/phase |
|---|---|---|
| digestive-solvent | metabolism-digestive-solvent:<agentId> | water/liquid only |
| absorbed-nutrients | metabolism-absorbed-nutrients:<agentId> | water/liquid only |

The absorbed compartment holds solvent only in this sprint; it is not a
solution or a glucose/fructose pool. These roles reuse the Sprint 008 owner
derivation but this executor does NOT accept a hypothetical plan as a
transaction or initialize stock from hypothetical contents. Pure solvent
water must have been explicitly allocated as actual physical samples at
bootstrap, or be present in an authorized paired snapshot. Empty registered
owners allocate no matter. No water is inferred from a body or the environment.
The caller explicitly authorizes directed routes and a rate in ng per modeled
hour, plus finite per-owner capacity in ng. Either direction may be permitted;
no default permission, no cross-individual route, no implicit intake, sink or
replenishment. These are simplified bulk pure-water moves, not osmosis,
intestinal transport, dissolution or actual physiological nutrient absorption.

Only these two derived roles are accepted even for grid-aligned transfers.
Body-water, digestive-food, waste-water, all potable/food source owners,
resource/chemistry owners, and other metabolic roles are excluded. The
initialization additionally checks the existing consumption owner registry
for collisions, eligibility and matching revision. The paired consumption
snapshot is read only; no second writable physiology or copied matter stock.
The trusted caller must supply the actual paired inventory and consumption
authority; equality of revision and matching owner identities is structural,
not proof of object identity or authenticated history. Existing authority
does not expose an inventory-binding capability. No support for hostile
callers or concurrent raw inventory mutation. The controller must reserve
these dedicated owners exclusively, revalidate permissions and avoid
out-of-band capacity changes. New owners are not World entities yet.

One transport authority per inventory object per agent is guarded by a
WeakMap/Set; different eligible agents can have independent cursors and
disjoint owners. All share the same inventory revision. No resetting via
reinitialize on the same object. No new mutable physiological state, and no
duplicate authoritative stock ledger. Capacities and permission rates are
fixed, detached and frozen at bootstrap/restore. Current balances derive from
actual indexed sample records each call. No mutation of existing modules,
materials, Physics, chemistry or World.

## Numerical convention and narrow representability

Existing ingestion grid q = 1/1024 kg = 976562500 ng. Every selected or
retained body/digestive/waste sample must still be grid-aligned, not merely
the total. The hypothetical chemistry accounting uses integer mg/mol and
micromoles: one micromole of a species weighs its integer mg/mol in ng.
For water, 1 µmol = 18015 ng; for sucrose, 342297 ng. The existing grid
cannot generally represent these individual quantities. Do not round them.

For actual pure-water transport the proposed contract is a **canonical
binary64 encoding** of integer ng in the existing inventory's kg fields.
It is not exact decimal arithmetic in PhysicalInventory. It is deliberately
narrower than Sprint 008's hypothetical safe-integer range:

- MAX_TRANSPORT_MASS_NG = 2^50 = 1125899906842624 ng (~1125.9 kg).
  Applies to each compartment capacity, each sample, moved total and rate
  (ng/hour). Positive samples/selected masses; capacities/rates may be zero.
  Bounded integer arithmetic on this range, BigInt for rate products.
- transportNgToKg(n) requires integer n in range and returns n/1e12 kg.
  At this bound adjacent integer ng are distinguishable in binary64
  (maximum kg ULP is 2^-42 kg, about .2274 ng). Product n's candidate
  round-trip error is less than half a nanogram: division error <= half
  kg ULP (~.114 ng), multiplication error <= half ng-scale ULP (~.125 ng).
- transportKgToNg(kg) forms a nearest integer candidate but requires the
  original kg to equal exactly its canonical encoding n/1e12. Reject
  noncanonical values, including one-ULP deviations. No normalization of
  the actual sample, tolerance top-up, rounding to q, or residual bucket.
  Zero is accepted only for arithmetic, not stored samples.
- For partial splits, preflight the actual existing subtraction
  beforeKg - movedKg. Require EXACT equality to encoding(beforeNg-movedNg),
  positive remainder and inventory movement resolution (1e-9 relative).
  The existing transact operation also checks mass/sensible energy at its
  usual tolerances. Do not fix a noncanonical remainder by changing the
  requested movement. Reject before staging. Full transfer preserves the
  original sample encoding. Resulting kg fields encode exact integer ng
  conservation at this adapter boundary, not mathematically exact real kg.
- isLegacyGridMassNg is diagnostic only: it does not authorize an owner
  transfer. For a future migration all actual sample masses and capacities
  must be validated, not rounded or inferred from an aggregate balance.

Examples:
| Existing kg | Requested ng | Result |
|---:|---:|---|
| .001 | 18015 | accepted; .000999981985 kg canonical remainder |
| .000001 | 1 | accepted; .000000999999 kg canonical remainder |
| .000001 | 18015 | rejected; floating subtraction gives noncanonical remainder |
| .001 | 1 | rejected; physical movement error ~3.996e-9 relative, above inventory limit |

Thus the smallest representable transfer depends on source sample scale,
not solely the ng integer grid. Fine transport cannot promise every
integer ng split; no automatic subdivision/recombination or correction.
Existing samples that are not canonical remain valid in the general
inventory but are not accepted in these registered compartments. The
legacy grid itself remains unchanged. Existing grid quanta within this
bound have exact canonical encodings, but some legacy mass/capacity
scales exceed this adapter's bound. The adapter must reject them if
registering such holdings in future. Arbitrary small positive quantities
and huge safe legacy capacities remain outside scope.

## Independently invoked actual transport

Import from src/sim/biology/metabolism/solvent-transport.ts (using .js
specifier). Example with an existing eligible consumption registration,
and actual sample ID 1 holding .001 kg liquid water under the source owner:

```ts
const transport = SolventTransport.initialize(inventory, consumption, {
  agentId: 2,
  compartments: [
    {role:'digestive-solvent', capacityNg:1_000_000_000},
    {role:'absorbed-nutrients', capacityNg:1_000_000_000},
  ],
  permissions: [{from:'digestive-solvent',to:'absorbed-nutrients',rateNgPerHour:1_000_000}],
});
const receipt = transport.advance({
  kind:'solvent-transport',agentId:2,from:'digestive-solvent',to:'absorbed-nutrients',
  startMs:0,endMs:3_600_000,expectedInventoryRevision:inventory.revision,
  selections:[{sampleId:1,massNg:18015}],
});
```

The caller explicitly selects positive quantities by stable sample IDs.
At most 64 distinct selections per interval, sorted by ID for deterministic
allocation. No source scan to silently choose a different sample; no
partial fulfillment when request exceeds source, capacity or rate. Each
selected sample must exist and belong to the authorized source and match
pure liquid water; all samples at both registered owners (including
unselected ones) are checked for identity, canonical mass and capacity.
Registered destination may be empty but must have sufficient capacity.
Compute integer available capacity by subtraction without epsilon.
Use whole transfer for exact sample amount, split and transfer for partial.
Every split leaves original ID on remainder, allocates a new ID for the
transferred portion, preserves material, phase and temperature. Different
temperatures remain separate; no mixing/heat, phase change, combination,
reaction or energy credit. Existing inventory performs the sole atomic
transaction; positive movement increments revision once. Capacity, rate,
sample selection and candidate receipt are validated before calling it.
No post-commit failure-capable validation; actual InventoryReceipt is
embedded, predicted lineage follows the ordered allocator contract.
Failure including a late split allocation failure leaves inventory, cursor,
physiology and all IDs unchanged. No sample is retired/deleted.

Receipt is a completed effect record with kind, agent, interval, source/
destination IDs, actual material and phase, moved ng/kg, after-balances,
revision, ordered movements (before/remaining ng, original/transferred
ID, moved kg, temperature) and actual inventory transaction receipt.
Aggregate kg is canonical encoding of total ng, not separately summed
double kg. No receipt-application method. The only biological effect is
ownership movement of existing solvent; no feeding relief, thirst change,
water turnover, elapsed biology or energy credit.

## Timing and persistence

One selected direction per contiguous positive interval, integer modeled
milliseconds from origin zero. startMs must equal throughMs; endMs must
be greater; request expectedInventoryRevision must equal actual current
revision. Exact BigInt rate check movedNg * 3600000 <= rateNgPerHour *
durationMs. Explicit request may be below budget; no automatic maximum,
fractional carry or unused processing debt. Sub-ng budgets cannot move
positive mass; use longer intervals if needed. No implicit elapsed biology.
Empty selections under a permitted route explicitly complete a no-op
interval, cursor advances but inventory revision does not; receipt status
no-op, zero mass, empty movements and null inventoryReceipt. Duplicate,
overlapping, skipped and stale requests fail closed. A failed interval may
be retried at the same boundary against current revision, not relabeled.
The caller owns actual time scheduling; relabeling a prior action as a
new interval is not retry protection. The state is bounded per agent:
version, frozen config, throughMs and current inventory revision only.
Persist with actual inventory and existing consumption snapshots at a
quiescent boundary. Restore the inventory, then consumption, then
SolventTransport.restore with the matching transport snapshot; validate
version, revision, cursor, registrations, capacity and actual holdings.
No mass totals, samples, physiological scores, rate debt or receipt log
in transport state. Disabled existing snapshots remain unchanged.
This synchronous in-process contract is not crash-safe persistence,
hostile snapshot authentication or a whole-World tick transaction.
Persist all participating transport states alongside the single inventory
and consumption authority. No use of both hypothetical and actual interval
cursors as competing authorities for the same stage.

## Actual verification scenarios

Run npm test or compile with npx tsc -p tsconfig.sim.json and execute
node --test tests/fine-compartment-transport.test.mjs. A deterministic
actual fixture preallocates .001 kg source water @15 C, .125 kg source
water @35 C, .000002 kg destination water @25 C, and .125 kg unrelated
retained crystalline sucrose @25 C. Stage 1 moves whole ID 1 plus
18015000 ng from ID 2 (new ID 5); stage 2 returns whole ID 5; stage 3
moves another 1000000 ng from ID 2. All water remains physical:

| Revision | Moved ng | Digestive solvent ng | Absorbed solvent ng |
|---:|---:|---:|---:|
| 0 | 0 | 126000000000 | 2000000 |
| 1 | 1018015000 | 124981985000 | 1020015000 |
| 2 | 18015000 | 125000000000 | 1002000000 |
| 3 | 1000000 | 124999000000 | 1003000000 |

Exact total water 126002000000 ng = .126002 kg. Tests independently sum
actual sample ng by material, reconstruct stable IDs and temperatures,
compare compensated sensible energy at 1e-12 relative tolerance and
repeat full paired snapshot/receipt sequence. The actual fixture emits
GAIA_FINE_SOLVENT_TRANSPORT with measured values. Additional tests cover
1 ng split, conversion and resolution rejection, finite capacity and
rate, forbidden roles/foreign owner IDs, unsupported sample, real late
allocation rollback, no-op interval, revision and replay, multiple
individuals, actual drink/feed/turnover between transport operations,
paired restore and unchanged physiology/consumption cursors. No claim
of exact thermodynamic conservation or real biological transport.

## Migration and integration gates (not enabled)

Body-water, digestive-food and waste-water grid validations must remain
unchanged until a separate coordinated migration. A future migration
must validate **all** affected sample masses and capacity values, exact
kg-to-ng encoding/range, destination authorization and stage capacity.
Convert existing exact grid quanta by integer multiplication, preserving
sample IDs, material, phase, temperature, totals, owner membership and
existing source eligibility. Do not simply remove legacy grid checks.
Define a single new resolution policy for all operations and restore
versions; retain legacy mode unchanged. Existing water turnover carry
has a denominator specific to q, so migrate its fraction exactly as
rational state or explicitly preserve old mode until a supported
boundary; never round or discard accrued time without a documented
policy. Preserve drinking/feeding sequences, physiological authority,
modeled tick origin, replay protection and any outstanding reservations.
Test old saves, finite capacities, partial remainders, mass/energy and
rollback across the entire coordinated migration. No automatic migration
or transfer into/out of legacy owners is provided here.

Actual dissolution must remove authorized solid sucrose from
digestive-food only when a committed, balanced solution formation
transaction creates corresponding accounted solute/solvent contents.
Only actual crystal removal frees the existing owner's capacity. A
hypothetical dissolution or a solvent transport receipt does not.
A future executor could initially remove only whole grid crystal
portions, preserving remaining legacy grid samples while representing
products at fine resolution; arbitrary stoichiometric remainder requires
migration. Never reclassify a crystal as an aqueous species or transfer
it into a fake food sink. Establish combined digestive volume/capacity,
solvent availability, concentration/solubility, solution enthalpy and
appropriate phase/thermal data before enabling dissolution/absorption.
The absorbed solvent-only owner cannot yet store solutes.

Sprint 008 chemistry has actual pure O2 and CO2 gas material IDs in the
reference catalog, but its graphite transaction is restricted to
dedicated chemistry owners and a reference heat account. This does not
establish respiration, gas pressure/volume, dissolved oxygen/CO2 or
biological transport permissions. Oxygen supply and product removal
remain hypothetical stages until explicitly registered actual sources/
destinations and gas/solution physical conditions are defined. Do not
derive metabolic oxygen from atmosphere, recycle waste, or invent
products. A future water product outlet must distinguish metabolic
water from independently supplied pure solvent; it cannot bypass the
legacy waste grid or potability contract.

Chemistry owns transformations: recompute from actual stable authorized
sample IDs, validate representable masses/remainders, C/H/O and actual
product ownership. Physics must settle actual coupled energy under
compatible references, including dissolution, sensible increments,
pressure/work and heat. Reference enthalpy or dietary metadata alone
does not grant metabolic energy, ATP, recovery or mechanical work.
World must schedule these operations explicitly at the existing
resolved-action/turnover/elapsed-biology boundaries, register owner
entities and preserve fail-stop completed-tick semantics. QA must
independently audit exact decoded ng and actual kg/thermal tolerances,
lineage, permissions, interval replay, legacy invariants and rejection,
then later actual elemental/energy conservation for transformations.
Old ingestion and turnover auditors do not cover these new owner roles
or off-grid samples. No audit changes, running World changes, automatic
feeding/digestion, real physiology or actual metabolic work in this PR.
