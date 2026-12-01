# Physical water turnover performance and explicit waste consolidation

GAIA Performance — Specialist Sprint 006. No changes to production World,
agent policies, inventory, biology, materials, thermal or existing QA modules.
The current generic conservative combine layer is sufficient for the experiment.
No automatic compaction is installed. Rates, intervals, consumption grid and
physical accounting are unchanged.

## Baseline and reproducibility

Combined main 0793fc57 (PRs #33–35 merged). The baseline-only commit 4661169
was checked out by PR CI 46560383428 as a merge into precisely that main;
345/345 tests passed and production build succeeded:
https://github.com/botsie02-lgtm/gaia/actions/runs/46560383428 .
Preceding integrated PR CI had 344 tests.

Use Node >=22.12:
```sh
npm ci
npx tsc -p tsconfig.sim.json
node scripts/benchmark-water-turnover-performance.mjs
node scripts/profile-water-turnover.mjs
node --test tests/waste-consolidation.test.mjs
npm test
npm run build
```

The exact QA fixture uses one 1 kg body-water:2 sample at 35 C,
123457 mg/h, one registered waste owner (waste-water:10), capacity 1 kg,
and the original QA initial physiology. No drink or elapsed physiology
in the fractional-loss fixture. The same inputs are processed by the
actual authority with no audit inside the baseline loop, then with the
existing independent adjacent-boundary audit in a separate pass.

| Measurement | 3600 x 1 second | 1 x hour |
|---|---:|---:|
| Loss kg | .123046875 | .123046875 |
| Carry numerator | 1511884800000 | 1511884800000 |
| Positive intervals | 126 | 1 |
| Zero intervals | 3474 | 0 |
| Live body samples | 1 | 1 |
| Live waste samples | 126 | 1 |
| Live samples | 127 | 2 |
| Inventory revisions | 126 | 1 |
| Allocation cursor | 128 | 3 |

Both reproduce exact mass and equal timing/physiology state; compensated
sensible energy difference at the final boundary is zero in this fixture.
Allocation histories differ. Baseline paired state SHA256:
subdivided 7b84f1439abcd5bb003b44410ffb2998b8b111de06c9ed66eeade545706b16b2;
continuous 4786e13e50914fded463751440b019171363787998a0423aff1beca584514aa5.
No historical snapshot golden hashes are imposed on future rule changes.

## Methodology and cost interpretation

`scripts/profile-water-turnover.mjs` measures one warmup and three measured
repetitions on fresh or restored paired authorities, median elapsed ms,
no performance assertion. Raw hour loops time actual production turnover
with no per-interval instrumentation, observer, serialization, or
consolidation. Profiled loops separately time individual calls grouped by
positive transfer and zero movement, wrap forOwner and transact on the
instance only (no source modification), and count body/waste owner queries,
inventory operations, revisions, and physical samples. Method timing is
inclusive of validation and receipt construction. Outside-transact time
includes lookup, validation, integer planning, allocation, receipt and
wrapper overhead; subtracting owner and transact timings gives a residual,
not a direct exclusive measurement of the private transfer planner.
Zero-transfer intervals still validate body/waste holdings and query
the source owner view; no inventory transaction occurs. The audited pass
uses the original QA loss observer, including its adjacent snapshots,
independent reconstruction and owner checks; do not compare it to a bare
solver as if both measured the same thing. It runs once, separately.
Same complete paired state digest is checked across the raw/profile/audit
arms and across repeated identical sequences.

At the end of the first subdivided hour the detached copy is compacted
by explicit 64-pair batches (until no compatible pair remains). The
compaction elapsed time includes reading the consumption registration
snapshot and invoking the existing generic consolidation; the single
measurement excludes clone/restore and independent receipt reconstruction.
The controller helper never uses a caller-supplied owner name alone
to certify waste registration. It requires the actual paired consumption
registration snapshot and explicit protection set. Compare 2000 body
queries, 2000 waste queries, 2000 waste-mass projections, 200 inventory
snapshots, 200 consumption snapshots, 200 serializations of a fixed paired
snapshot, and serialized byte size on both detached states. Follow both
with another exact 3600 x 1 second hour, not a larger interval or reduced
loss frequency; measure fresh paired restores before/after compaction.
The same finite body and nonzero carry are used. No automatic repeated
compaction during the continuation. Compare per-owner/material/phase/exact
temperature mass and normalized non-waste ordering, not identical IDs.

Complete World comparisons use seed 42 with 14 agents, the existing
40-tick 60-second demonstration (thermal on, range 2, capacity 512, 20 kg
water at 27,16, .5 kg dose, 1 kg body, 1.6 relief/kg, initial thirst .95,
rate 500000 mg/h), and the 60-tick hourly repeated demonstration
(adaptive on, thermal off, range 0, 2 kg at 24,16, .5 kg dose/capacity).
Each holds all parameters fixed except the turnover option; disabled
is not a zero-rate simulation. Event capacity 4096 in both arms preserves
the actual committed drink/loss events for counting; this is an explicit
benchmark setting. Generation, final accounting, history queries, digest
and 20 complete World snapshots are outside timed step loops.
Warm both modes, alternate three measured repetitions. Also execute a
separate instrumented World pass with timers around actual turnover calls,
and a separate demo pass with independent adjacent turnover auditing
around actual authority calls. These wrappers are never installed by
production. Compare complete snapshot hashes only within identical mode
and schedule; no World-state equality claim between turnover on/off.

Heap before/after indicators are process-wide V8 heapUsed observations.
Repeated fixture snapshots, JIT, garbage collection, audit allocations and
concurrent CI affect them; they are not retained sample bytes, peak memory,
or isolated index overhead. Serialized bytes are exact for the selected
JSON representation, not retained heap. Timings are CI observations
subject to runner scheduling, CPU/JIT/GC; no universal scalability claim.
Report sample counts, actual revisions and operation counts independently
of wall-clock performance.

## Why waste-only consolidation is narrower than general consolidation

The existing combine module matches identical owner, catalog material,
phase, and exact temperature. Waste is registered liquid water on the
1/1024 kg grid. Each same-temperature combine retires two IDs and assigns
one new monotonically allocated ID. Existing inventory validation and
atomic transaction staging remain authoritative. For a registered valid
waste owner, safe integer quantum totals ensure same-grid sums remain
representable, but existing numerical energy/capacity validation still
applies. Do not skip a failed pair silently. Disjoint pairs in each
batch, stable ascending scan/second-ID order, maxPairs 1–256; an empty
batch consumes no revision/cursor and is not a physical commit.
The benchmark uses 64, not a production scheduling recommendation.
Repeated explicit requests must refresh the current revision and protected
live IDs. An empty exclusion list is a caller assertion of no protected
references, not evidence that none exist. Invalid/retired/duplicate
exclusions fail closed. Never compact body, potable source or unrelated
owners with this experimental adapter, even if they contain the same
material and temperature.

The waste owner currently is a retained, nonspatial discharge compartment.
It is not selected for drinking, body transfer, ordinary resources or
World thermal contact scheduling. Therefore compaction cannot change the
immediate IDs/temperature/mass/ordering of source and body holdings.
It does advance the global allocation cursor and revision: future split
IDs and receipt revision metadata may shift, including other materials.
Order relative to all preexisting IDs remains monotonic; compare subsequent
source selection by ordered pre-call records, not by an assumption of equal
new IDs. The current scheduler uses actual registered owner balances and
fresh revisions. A waste-only operation itself changes no timing, carry,
physiology, drinking sequence or goal state; the consumption snapshot's
inventoryRevision field does change. The experimental tests verify paired
standalone continuation across nonzero carry and distinct potable temperatures,
actual subsequent drinking/turnover receipts and explicit elapsed physiology,
and a complete World paired scenario compacted once at tick 2 in the
hourly repeat fixture (then continue through tick 60). Existing history
is unchanged at compaction; old references remain historical.
No arbitrary future equivalence, complete World restoration, or universal
thermal trajectory claim. Exact IDs/receipts/snapshot equality is expected
only between repetitions of the same explicit compaction schedule.

## Proposed World contract (not implemented)

1. Only an opt-in privileged controller can authorize a registered retained
   waste compartment, verify it is excluded from thermal and any other
   active physical process, certify actual owner registry and authority
   pairing, and resolve every active reservation/protected reference.
   Exclude any provenance-sensitive matter, future treatment inputs or
   external handles. Do not authorize by namespace alone.
2. Use a completed enhanced-tick boundary (phase ready, completedTick
   equals tick) after all actions, turnover, elapsed physiology, adaptive
   feedback and thermal contacts. Never act inside a failed/partial tick,
   between planning and consumption, or as recovery for a failed interval.
   Freeze new reservations during commit. Revalidate the current revision,
   then invoke the generic combine once per budgeted owner in deterministic
   owner order. A budget must bound both number of owners and pairs per
   maintenance phase; the existing pair cap does not bound discovery
   or exclusion scans. A failed batch aborts without mutating that batch;
   previous successful batches are committed, not a global transaction.
3. Publish an explicit ordered compaction receipt at the committed tick,
   including previous/new revision, retired IDs, new IDs and source/result
   physical properties. No turn of modeled time, thirst relief, mass loss,
   retry reset or invented biological outcome. Refresh any subsequent
   expected revision; do not reuse cached actions/receipts. Never replay
   an old interval even when the revision has been refreshed.
4. Persist paired inventory and consumption state after the maintenance
   boundary; old consumption snapshots with pre-combine revision cannot
   be restored against the new inventory. Store an ordered event/checkpoint
   boundary if full historical reconstruction is required, not unbounded
   tombstones or automatically aliased retired IDs. Event history alone is
   bounded and insufficient for full reconstruction. A zero-op does not
   advance revision, so repeated empty requests are harmless, not proof
   of a successful transaction. Committed positive compaction requests
   reject stale revision.
5. QA: retain existing adjacent drinking/loss auditors and observe their
   actual before/after states without interposing compaction. Add a separate
   independent adjacent combine observer: verify explicit registered owner,
   all sources distinct live and compatible, protected IDs unchanged,
   fresh monotonically allocated result IDs, exact grid mass and sensible
   energy tolerance, and no mutation outside targeted owner. Validate
   unchanged consumption body/turnover/sequence/carry excluding the
   inventory revision field, and reject unauthorized retirement. For a
   stream including compaction, reconcile each combine: -1 live sample,
   +1 allocation cursor, two retirements and one creation; each nonempty
   batch +1 revision, no-op +0. Include split/whole transfer/drink/turnover
   events and other valid transactions in chronological order. Cannot
   infer transient sample identities from end-of-tick snapshots alone.
   The experimental verifier checks actual adjacent compaction lineage
   independent of the selection algorithm; existing QA modules unchanged.
6. Future waste treatment, chemical composition, spatial relocation,
   reservation, pressure/thermal or contact participation invalidates
   the current isolation argument. Revisit identity, provenance,
   temperature, geometry, solver and audit contract before authorizing.
   No waste becomes potable and no thermally distinct samples are averaged.
   Conservative compaction reduces storage fragmentation, not physiological
   loss demand or modeled environmental energy.

## Remaining risks

The current turnover algorithm scans/sorts waste samples and validates
each sample's quantum count even on zero-movement intervals, and consumption
snapshot repeats that validation. This grows with accumulated fragments.
Waste-only consolidation reduces compatible fragments, not the frequency
of intervals, and fragments accumulate again on continued positive loss.
All-distinct temperatures cannot be consolidated. Cost of discovery is
O(k log k + E) for k owner samples and E protected IDs; transaction work
bounded by B pairs. The experimental helper's consumption snapshot
validates all registered bodies/wastes, an additional cost; future
controller integration should not hide it. No changes to production
authority or independent QA; no memory or speed threshold. Large populations,
shared waste owner contention, extreme quantities and future waste chemistry
require separate measurements.
