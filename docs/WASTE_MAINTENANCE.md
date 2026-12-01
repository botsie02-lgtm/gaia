# Explicit waste-water maintenance foundation (Sprint 007)

No World, policy, biology, material, existing inventory/consolidation or QA
algorithm changes. This module is never called automatically. It is a
privileged controller-only foundation for retained, non-contacting,
nonpotable waste-water compartments, not waste treatment or a new
physiological operation.

## Baseline

Main 5f807de932d07d5363b622b2d179009a7ee6da0e; PRs #36–39 merged.
Prior integration CI 46563005865: 375 tests, build passed. Baseline-only
head 361a7cc338dbb1aa647d5fd23cc67f42a436773f:
[CI 46565109145](https://github.com/botsie02-lgtm/gaia/actions/runs/46565109145)
checked out f62b206, explicitly merging that head into 5f807de; 376/376
tests passed, no failures/skips, TypeScript and production build passed.
Original fractional-loss fixture reproduced exactly before implementation:
1 kg at 35 C, 123457 mg/h, 3600 one-second intervals; loss .123046875 kg,
carry 1511884800000, 126 positive/3474 zero intervals, 127 live samples
(126 waste, 1 body), revision 126, cursor 128, compensated final energy
difference zero. Complete paired hash
7b84f1439abcd5bb003b44410ffb2998b8b111de06c9ed66eeade545706b16b2.

## Controller contract

```ts
import { WasteMaintenance } from './src/sim/inventory/maintenance/index.js';
const maintenance = WasteMaintenance.initialize({
  inventory, consumption, trustedPairedAuthority: true,
});
const receipt = maintenance.run({
  boundary: {
    phase: 'ready', tick: completedTick, completedTick,
    expectedInventoryRevision: inventory.revision,
  },
  eligibleOwners: isolatedRegisteredWasteOwners,
  protectedSampleIds: liveProtectedIds,
  maxOwners: 4, maxPairs: 32, maxPairsPerOwner: 8,
});
```

The controller certifies these are the actual paired live authorities and
that a complete, quiescent tick has finished. A ready marker and matching
revision are necessary but not authentication. The module cannot inspect
PhysicalConsumption's private inventory reference or prove World time,
ownership permissions, reservation completeness, isolation or provenance.
The explicit literal trust flag is not security. It binds both instances
for this scheduler lifecycle, checks their types, requires a fresh
consumption snapshot with enabled turnover and matching revision, and
validates every eligible owner's canonical registration and liquid-water
grid holdings in the supplied inventory against the authority's actual
waste balance. Two different inventories with equal revisions and
balances can still pass; never pair independent copies.

Eligibility is an explicit controller-supplied subset of registered
wasteOwners, not inferred from a prefix. Registered but excluded owners
are not visited. Empty registered owners are allowed. Body-water,
potable, digestive-food and unrelated holdings are never targets.
The consumption snapshot validates existing body, turnover, waste and
nutrition state; it is not an invitation to modify other reservoirs.
The caller must stop new reservations, resolve pending actions and
supply the full current union of protected live IDs (including those
at other owners) across the synchronous invocation. Empty array
certifies no protections; omission, duplicates, invalid/retired IDs
reject before mutation. No automatic reservation discovery or guarantees
about external references. Never target a compartment participating in
thermal contacts, treatment, chemistry, storage transfers or other
identity-sensitive processes.

## Bounded deterministic schedule

All eligible owner IDs are sorted lexically (ASCII canonical
waste-water:<positive safe integer>; e.g. :10 precedes :2).
Start at the first ID strictly greater than lastOwnerId, wrapping to
the first if none; null starts at the first. No array index dependent
cursor; a removed owner remains a valid ordering anchor. Visit each
owner at most once per phase, regardless of whether it has an eligible
pair. Stop at min(maxOwners, eligible count), maxPairs, or first
failed batch. maxOwners and maxPairs are safe integers 1–256;
maxPairsPerOwner is 1–maxPairs. The actual owner budget is
min(maxPairsPerOwner, remaining total pairs). Each visit invokes the
unchanged conservative consolidateSamples once with current revision.
Only exact owner/material/phase/temperature matches, disjoint input
pairs per batch, ascending stable ID selection, no within-batch chaining.
Neither rate nor elapsed biological time is changed.

Cursor is version 1, lastTick (null initially) and lastOwnerId
(null initially). Cursor advances after every attempted owner including
no-op/failure; empty eligibility consumes tick without moving owner
anchor. With a fixed nonempty eligible set and positive budgets, each
accepted phase attempts at least one owner and advances monotonically
around the ring. Every owner receives an opportunity within at most
N successive accepted phases for N owners, even if earlier owners
exhaust pair budgets or fail (assuming invocation continues at later
ticks). This is opportunity fairness, not a guaranteed successful
combine; reservation or incompatible temperature can prevent all
work. Churn has no fixed-set latency bound. At most 256 owner
attempts and 256 combines/512 retirements per receipt, O(1) retained
scheduler state; no retained lineage history. The caps bound attempts,
transactions and receipt size, NOT full registry snapshot validation,
eligibility/protection scans, sorting or owner discovery. Snapshot
validation scans all registered compartments, and the eligible balance
preflight also scans the requested owners. For k samples at a visited
owner and E protected IDs, generic planner O(k log k + E) and staged
changes O(pairs); controller needs a separate measured work/latency
budget for larger populations. No claim of constant CPU cost.

## No-op and failures

Preflight invalid/stale/untrusted input, invalid tick or budget, missing
turnover, incompatible holdings and exclusions throw without publishing
a cursor or inventory changes. Accepted invocations consume a strictly
increasing completed-tick label even if all visits are no-ops or a
failure occurs. One scheduler per lifecycle; restore its cursor alongside
the paired inventory, consumption and logical tick. Reinitializing or
duplicating the scheduler can bypass replay protection and is forbidden.
No crash-safe persistence or full World restore.

A nonempty owner batch uses one existing atomic combine transaction.
Each successful pair retires exactly two IDs, allocates one fresh ID,
preserves same owner/material/phase/exact temperature, conserves grid
mass and modeled sensible energy within existing numerical checks.
One committed owner batch advances global revision once. No-op visits
have empty lineage, no revision or cursor allocation change. The
scheduler does not mutate consumption state; the snapshot's
inventoryRevision follows the inventory. Feeding sequence and digestive
holdings remain intact. No time/carry/relief or artificial water loss.

If an owner combine throws, stop and return failed (no commits) or
partial-failure (one or more earlier commits), with ordered attempt
prefix, failed owner, before/after revision, last attempted cursor,
and all already-committed lineage. The failed transaction is atomic
under the existing inventory contract; earlier commits remain committed.
No implicit rollback across owner batches, no retry in the same tick,
no attempt to skip a failed owner and pretend success. Unexpected
combine exceptions are treated as failure, not success; the stable
failure code does not authenticate underlying error cause. A caller
should fail-stop maintenance, record the returned prefix, verify actual
boundary and investigate the failure, not assume it is recoverable.
At a later completed tick, explicit fresh eligibility, revision and
protection list are required; scheduler resumes after the failed owner.
This prevents replay of a committed prefix but is not a promise to
recover a failed World tick or process crash. Do not rely on catching
allocation/runtime failures outside the synchronous inventory contract.

Receipts are immutable, with status, phase tick, previous/new revision,
cursor before/after, ordered owner attempts including no-op/failure,
per-batch existing consolidation receipts with source IDs/masses and
result ID/mass/owner/material/phase/temperature, and flattened created
and retired IDs and combination count. No receipt-application API.
Persist bounded historical receipts/checkpoints externally; old IDs are
historical, never aliases for a new live result. Controller must publish
the actual committed prefix before reporting failure. Do not reapply old
receipts or update stale biological requests just to force success.

## Independent verifier

`src/sim/inventory/maintenance/verify.ts` accepts actual immediately
adjacent inventory + consumption + maintenance snapshots, the request,
and returned receipt. No production planner call. It derives eligibility,
round-robin order, pair budgets and disjoint compatible pairs by scanning
earlier unmatched records independently; reconstructs the full resulting
sample registry, actual new IDs, retirements, per-owner batch revisions,
cursor and stop condition, independently computes mass and sensible
energy using catalog cp and absolute-zero reference. Checks exact grid
waste mass per registered owner (BigInt quanta), unchanged unrelated
records including source/body/digestive, exact same temperature and
phase, pair tolerance, finite aggregate and global 1e-12 relative energy
tolerance, unchanged complete consumption snapshot except inventory
revision (including nutrition metadata). Test harness also compares
indexed owner views against full scans. The verifier is an observer,
not a runtime authority, and its full scans are intentionally not a
production optimization. It verifies a returned failed prefix's actual
unchanged failed batch, not whether a claimed exception really occurred;
caller must observe actual execution. No existing QA algorithms changed.
Its scope is finite safe-aggregate snapshots, not hostile save
authentication or arbitrary overflow/underflow model.

Existing drink/loss/feed auditors must retain their exact adjacent
boundaries. Future integrated QA needs a separate maintenance commit
stream with ordered receipts (including partial failures) and independent
actual adjacent captures, not silently relaxing split-only checks.
Reconcile liveCountDelta = splits - combines; cursorDelta = splits +
combines; revisionDelta = nonempty owner batches plus other committed
transactions. Whole transfers do not allocate. No-op maintenance
updates only scheduling cursor, not inventory revision. Historical
drink/loss/feed IDs remain valid records of prior actual transfers,
even if later retired. Do not compare historical receipt revision to
current revision as though no later operation happened. Existing
complete tick auditor must either sample before maintenance or
reconstruct maintenance separately in chronological order. Extend
nutrition-aware material/owner checks without treating digestive
matter as water. Do not insert a combine between a drink/loss
transaction's observed before/after snapshots.

## Profiling methodology

```sh
npm ci
npx tsc -p tsconfig.sim.json
node scripts/benchmark-waste-maintenance.mjs
node --test tests/waste-maintenance.test.mjs
npm test
npm run build
```

Detached representative workloads: exact fractional fixture from
Sprint 006; skewed four registered owners with 256/64/32/8 one-quantum
fragments alternating 12/42 C and one protected sample ID. 20/40
explicit synthetic maintenance boundary labels respectively (no
elapsed biology in these detached workloads). Budgets 4 owners,
32 total pairs, 8 per owner. Count visited owners, no-ops, actual
combinations/batches, allocation cursor, revision, live counts,
and exact material/temperature partitions. Record 200 paired snapshot
creation+JSON serialization calls before/after, including scheduler
state after. Warmup + three measured repeats; separate full independent
verification pass, same full state digest within each schedule.
No production wall-clock reads, timing thresholds or retained heap
claims. HeapUsed is process-wide and GC/JIT-dependent.

Complete World fixtures reuse Sprint 006 seed 42 demonstration
(14 agents, 40 x 60-second ticks, thermal enabled, 20 kg finite water,
rate 500000 mg/h, dose .5 kg, 1 kg capacity) and repeated hourly
scenario (60 x 3600 s, adaptive on, thermal off, range zero, 2 kg at
same tile, .5 kg dose/capacity). Turnover stays on in BOTH arms;
one arm never invokes maintenance, the other explicitly invokes
it after every completed ready tick using the same budgets and
all registered waste owners, with an empty exclusion list certified
for these controlled reservation-free fixtures. No World code changes.
Separate timed step loops, maintenance, independent verification
and final 20 complete World JSON serialization calls (outer wrapper
includes cursor only when enabled). One warmup, three alternated
measured repeats and one independent audited maintenance arm. Compare
same-schedule full digests and across-arm semantic digests of ordered
non-waste records, exact physical partitions, full consumption state
except revision, agent state and actual drink/loss event summaries.
Full World snapshots differ intentionally; no universal future
thermal trajectory equivalence. Maintenance receipts are observed but
not appended to World history in this experimental harness, so JSON
size excludes future maintenance receipt event overhead. This choice
must be considered before real integration.

## Integration recommendation

Keep off by default. Only a controller-approved completed ready tick,
after all actions/time/feedback/thermal, with explicit eligibility,
fresh revision, full protected ID set and a stable bounded policy.
Start with isolated waste; preserve same-temperature rule. Do not
compact body, source, digestive or thermally participating holdings.
Future thermal contacts or waste treatment invalidate the isolation
assumption; sample retirement changes IDs, capacity granularity,
possible ordering and contact topology. Even isolated waste changes
global revision and allocation IDs, including later non-waste splits.
Normalize only appropriate metadata for semantic comparisons; do not
claim byte equality across intentional retirement. Revisit storage
geometry, provenance, treatment and chemistry before any eligibility
expansion. Profile real controller validation/receipt persistence and
large populations separately. No automatic World maintenance, full
World restore, unbounded history, new reservation authority or
unfinished branch dependence.

## Measured results — 2026-12-01

Two actual PR CI captures on the same combined main:
- A: [46565912680](https://github.com/botsie02-lgtm/gaia/actions/runs/46565912680)
  at 47725423, checkout ba306fd.
- B: [46566121049](https://github.com/botsie02-lgtm/gaia/actions/runs/46566121049)
  at 48e1464d, checkout fd0e529.

Both passed 384/384 tests, zero failures/skips, TypeScript and build.
The eight additional tests relative to baseline include seven focused
regressions and the benchmark capture. The baseline itself adds one test
to 375 original tests. The first focused test run (46565755976) had
382/383 passing: the skewed fairness fixture expected full compaction
after eight phases but still had eight live samples. Extended the fixture
to sixteen phases without changing budgets, selection or production code;
46565798148 verified 383/383. Opportunity fairness is not a fixed-phase
guarantee of full consolidation. The capture remains in default CI;
no timing threshold or existing test removed.

### Standalone

| Fixture | Samples | Waste | Pairs/batches | Owner visits/noops | Revision | Allocation cursor |
|---|---:|---:|---:|---:|---:|---:|
| Fractional, 20 phases | 127→2 | 126→1 | 125/18 | 20/2 | 126→144 | 128→253 |
| Skewed mixed, 40 phases | 360→9 | 360→9 | 351/49 | 160/111 | 0→49 | 361→712 |

Each of the four skewed owners received exactly 40 opportunities;
separate 12/42 C groups and the protected sample account for nine
remaining records. Body sample stays one in fractional; zero in skewed.
Exact per-owner/temperature mass partitions in both. Maximum absolute
adjacent and final modeled energy discrepancy 0 J for fractional and
5.820766091346741e-11 J for skewed, within tolerance.

| Cost/fixture | A | B |
|---|---:|---:|
| Fractional maintenance ms | 1.231 | 1.201 |
| Skewed maintenance ms | 6.033 | 4.424 |
| Fractional 200 paired snapshots+JSON before/after ms | 16.337 / 1.538 | 11.817 / 1.163 |
| Skewed 200 paired snapshots+JSON before/after ms | 31.957 / 2.735 | 31.540 / 2.132 |
| Fractional separate independent verification ms | 5.057 | 2.703 |
| Skewed separate independent verification ms | 34.214 | 11.619 |

Serialized paired JSON bytes 15938→866 (fractional), 44396→1726
(skewed), including cursor only after. Standalone heapUsed before→after
A: 14106040→15196464 and 13999000→10832768; B: 14770936→13543856
and 14628664→11461368. Process-wide GC indicators only; no retained
memory inference. The before-serialization timing uses three consecutive
measurements without a separate preceding warmup; the maintenance
runs themselves use one warmup and three repeats. Independent verification
timings include after-capture and verifier but exclude the pre-capture
and external owner registry preparation. They are not total audit overhead.
Raw timing excludes independent snapshots/verification.

### Complete World — turnover enabled in both arms

| Scenario | Maintenance | Final live/waste/body | Revisions | Cursor | Drinks/losses | Pairs/batches | Visits/noops |
|---|---|---|---:|---:|---:|---:|---:|
| Demo 40 | off | 713/527/14 | 587 | 714 | 14/527 | 0/0 | 0/0 |
| Demo 40 | on | 260/74/14 | 733 | 1167 | 14/527 | 453/146 | 160/14 |
| Repeat 60 | off | 139/4/0 | 8 | 140 | 4/4 | 0/0 | 0/0 |
| Repeat 60 | on | 136/1/0 | 11 | 143 | 4/4 | 3/3 | 240/237 |

All start with 136 samples. Every demo owner received 11 or 12 visits;
every hourly repeat owner received 17 or 18. Exact per-material mass,
compensated final and adjacent sensible-energy discrepancy zero in all
World arms. Identical cross-arm semantic digests (see scope above),
not identical full snapshots. Raw and audited maintenance schedules
produce identical full digests within each arm. Exact repeated physical
partitions and complete consumption state except inventory revision;
no changes to loss duration, frequency, receipt mass, relief or sequences.
No maintenance history event is included in measured World serialization.

| Scenario / maintenance | Step ms A/B | Maintenance ms A/B | Total ms A/B | 20 serializations ms A/B | JSON bytes |
|---|---:|---:|---:|---:|---:|
| Demo off | 236.615/144.339 | 0/0 | 236.615/144.339 | 314.899/139.066 | 678579 |
| Demo on | 244.777/110.584 | 6.492/3.261 | 251.269/113.845 | 273.725/108.136 | 623806 |
| Repeat off | 89.811/29.470 | 0/0 | 89.811/29.470 | 52.898/16.427 | 106069 |
| Repeat on | 89.543/29.933 | 2.846/.912 | 92.389/30.845 | 53.230/16.168 | 105815 |

Raw medians separately reported (three measured runs after warmup); total
is median of step plus maintenance per repetition. Separate independent
verification after-capture + verifier cost A/B demo 19.277/7.577 ms,
repeat 12.948/4.062 ms. Timings reflect shared CI, not isolated CPU.
Demo total elapsed slightly worsened in A and improved in B; no reliable
whole-World speedup claim. Repeat workload mostly no-ops and total cost
increased in both runs. Smaller serialized representation does not
guarantee proportional World size reduction because existing history
and other state remain; future lineage events add overhead.

HeapUsed indicators bytes A/B before→after:
demo off 43554632→27893208 / 34608024→36430680;
demo on 19718816→33174592 / 35168768→25839448;
repeat off 36516464→41872384 / 45298936→36619648;
repeat on 41287624→34279520 / 36660704→45557600.
No precise retained heap or peak memory claim.

Full deterministic digest identifiers (both runs):
- fractional: 55873efd8a8bb5289f2ba837cad65e2db68b93e8e84c719410f717ca6de76cb0
- skewed: 7b846145785b902704219c478ca43fe790dcd0d09abca236b5f56b945434dffe
- demo off: 60dc7c2b56163368e8f168d04b66fe64afbf39b884bd6672cb66ae3de5d2c763
- demo on: 06fb0abe4a5131901efc1077cac50105e77992062ddfdbb92d01236e71ac4e34
- repeat off: 7eafadf08ac05ee417dc3f588696a04801fb77830bc0cbb1e0ed38d22c8f48fb
- repeat on: 71c5a0bc0f91af977909df66c475371ec273f8a603da58a5becd64fd284594fd

The main benefit is bounded explicit identity-changing fragmentation
mitigation, not demonstrated universal throughput improvement. Before
integration, choose and measure an opt-in cadence, threshold and budget
with World and QA specialists; avoid routine no-op sweeps where they
cost more than the storage they save. Do not alter loss frequency.
