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
