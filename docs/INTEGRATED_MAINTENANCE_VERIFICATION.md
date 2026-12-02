# Independent integrated waste maintenance verification — Sprint 010

Base bab2e303eed7e03936e026af4a29a9b3d35d3572; PRs #50–54 merged.
Independent scripts and tests only. No production inventory, consumption,
maintenance, World, policy, thermal or existing QA modifications.

## Baseline and reproduction

The preceding merged integration candidate 341448de was verified in
[CI 46784915763](https://github.com/botsie02-lgtm/gaia/actions/runs/46784915763):
486/486 tests, TypeScript and build. The exact-main baseline-only head
dbd03a940a3ac928ec54e51827750d2c892fb622 was verified in
[CI 46787506733](https://github.com/botsie02-lgtm/gaia/actions/runs/46787506733).
Checkout 97947bb explicitly merges that head into bab2e30. 526/526,
zero failures, skipped, cancelled or todo; TypeScript and Vite build.
The extra baseline test checks disabled maintenance shape; combined main
has 525 existing tests. The implementation was prepared while the
dedicated baseline-only run was executing; preceding integrated CI was
verified first. No production change was made.

All six original GAIA_WORLD_MAINTENANCE_BENCH rows reproduce sample counts,
waste counts, revisions, allocation cursors, combinations, batch counts,
events, physical outcomes, energy and full snapshot hashes exactly.

| Scenario | Policy | Samples/waste | Revision | Cursor | Pairs/batches | Maintenance events | Bytes |
|---|---|---:|---:|---:|---:|---:|---:|
| thermal 40 | off | 684/503 | 672 | 685 | 0/0 | 0 | 531076 |
| thermal 40 | eager | 255/74 | 825 | 1114 | 429/153 | 39 | 627931 |
| thermal 40 | conservative | 447/266 | 709 | 922 | 237/37 | 10 | 574584 |
| mixed 100 | off | 1072/840 | 1581 | 1073 | 0/0 | 0 | 997075 |
| mixed 100 | eager | 246/14 | 1862 | 1899 | 826/281 | 71 | 1176568 |
| mixed 100 | conservative | 354/122 | 1678 | 1791 | 718/97 | 25 | 1109040 |

Thermal: 14 drinks and 503 positive losses. Mixed: 14 feeds, 14 drinks,
840 positive losses. All six mass totals exact, compensated energy error
zero. Eager decreases live count by 62.7%/77.1% but increases full JSON
bytes by 18.2%/18.0%; conservative reduces 34.6%/67.0% with bytes
increasing 8.2%/11.2%. This is evidence that inventory reduction alone
is not an adequate save-size metric.

| Scenario | Policy | Baseline step loop ms | Scheduler ms | 20 snapshots ms |
|---|---|---:|---:|---:|
| thermal | off | 241.688 | 0 | 69.474 |
| thermal | eager | 184.726 | 6.999 | 52.663 |
| thermal | conservative | 176.924 | 2.312 | 48.062 |
| mixed | off | 437.184 | 0 | 74.638 |
| mixed | eager | 449.187 | 6.604 | 93.312 |
| mixed | conservative | 630.369 | 6.617 | 138.671 |

Single measured repeat after warmup; shared runner timing is variable.
Do not compare absolute ms across runner jobs as controlled CPU samples.

## Independent actual-call observer

`scripts/integrated-maintenance-audit.mjs` wraps actual synchronous
inventory.transact, drink/feed/turnover/time, scheduler.run and event
append on one fresh World; detach in finally. Scheduler wrapper is
prototype-scoped and requires exclusive single-World execution. This is
test tooling, not a production reservation or authorization mechanism.
Only the six-material nutrition/turnover World scope is supported.
No chemistry, fine-resolution transport, arbitrary additional inventory
authorities or concurrent calls. Existing scoped auditors remain intact.

1. The actual call phase, agent, revision and contiguous time are checked.
   Reuse existing independent nutrition-aware adjacent auditors for real
   drinking, feeding, turnover and time. They reconstruct actual source
   selection and physical movements, validate whole paired state, both
   sequences, physiology and fractional arithmetic. No request inferred
   from decision labels. Rejected calls are checked against unchanged
   adjacent state. Time advancement reuses the pure biology rule, not an
   independent physiology model.
2. Observe every actual transaction in chronological order (including
   unrelated ordinary resource and thermal commits), verify each before/
   after snapshot and reconstruct split/transfer/combine lineage with
   actual stable IDs. Heat is restricted to the existing single-contact
   transaction, verify invariant physical fields and pair energy; retain
   actual resulting temperatures rather than rerun the production solver.
   Failed actual transaction must leave the snapshot unchanged. Replay
   the captured transaction journal from the initial inventory and compare
   the actual final registry, revision, next ID, sample count and full
   records. The journal records actual ops and receipts, including the
   enclosing consumption call and observed heat endpoints.
3. At scheduler entry independently derive eligible owners from complete
   sample scans, canonical actual consumption registrations, exact
   temperatures and explicit protected IDs. Verify cadence, completed
   tick, all actual individual outcomes and turnover cursors, resolved
   adaptive/recovery feedback, isolation from the live thermal graph,
   budgets, ready boundary and fresh revision. Reuse
   verifyMaintenanceBoundary to independently reconstruct the actual
   scheduler result from immediately adjacent paired state. Match its
   claimed created/retired IDs to actual committed inventory receipts and
   failed attempt count to observed transaction rejection. On cadence
   with no scheduler call, independently verify no eligible owners.
4. At every tick compare actual event publication order, committed
   consumption movement/revision references, actual maintenance attempts
   and lineage event against the scheduler result. All original event
   objects remain immutable; external observer archive is independent of
   bounded live history. Retired IDs never reused, historical references
   to actually transferred IDs remain evidence, not live handles.
   Explicit protected waste ID is retained across maintenance boundaries.
5. At completed boundary reconcile exact per-material mass, compensated
   sensible energy to relative 1e-12, allocation/revision accounting,
   actual one turnover and time call per individual and the retained
   ledger as the suffix of actual publication. Failure fixture injects
   a second combine rejection in the real inventory transaction path
   (not a fabricated scheduler receipt); verify actual committed prefix,
   failure publication, completed interval, and fail-stop/reentry rejection
   unchanged. A tiny-ledger fixture checks evicted history against the
   captured archive; no production event is suppressed.

This observer is intentionally expensive, full scans and adjacent snapshots.
The captured journal/archives are finite test-run data, not a proposed
unbounded runtime memory buffer. It does not prove crash recovery,
authenticity of external reservations, durable atomic archive publication,
or general equivalence with future thermal/waste/chemical processing.

## Independent performance experiment

```sh
npm ci
npx tsc -p tsconfig.sim.json
node --test tests/integrated-maintenance-verification.test.mjs
node scripts/benchmark-integrated-maintenance.mjs
npm test
npm run build
```

Benchmark script compares off, eager (cadence1/threshold2) and conservative
(cadence4/threshold4) with the same 4-owner/32-pair/8-per-owner limits.
Seed42, 14 agents, 60-second ticks, finite water 20kg, .5kg dose, 1kg
body capacity, loss500000mg/h; thermal enabled in both demonstrations.
Mixed adds 8kg sucrose, .125kg dose, .5kg digestive capacity and
adaptive+discovery+search recovery. All unchanged from merged benchmark.
Short workloads 40/100 ticks; longer 400/600 ticks. Do not alter initial
mass, rates or tick duration to improve measurement. Default test uses
one warmup and one raw measured repeat plus a separate profiled run;
standalone command three measured repeats. Raw and profiled complete
snapshot digests must match within each schedule. Cross-arm semantic
digest includes actual material partitions, ordered non-waste physical
records, agent and policy state, actual consumption snapshot except
revision, and normalized latest outcome movement quantities. Full
non-maintenance event summaries compared from actual publication even
when live history evicts different events. No byte-equality assertion
across intentional retirement, no universal future behavior guarantee.

Times outside production simulation:
- Raw step elapsed includes production maintenance/history; no full
  independent observer inside timed loop. Profiled step elapsed includes
  wrappers, capture of immutable published event references and timers.
- Scheduler.run time includes existing planner, validation, transactions
  and receipt construction. Not total controller phase time.
- Pre-scheduler owner lookup timings include registry and thermal queries.
  Separate consumption snapshot validation, then actual waste-owner scan
  from first eligible scan lookup to scheduler entry (or step completion
  if no eligible owner); this is a scoped window including request
  preparation/last-check update, not exclusive CPU instructions. Count
  scanned owners and returned fragments; lookup-only subset overlaps
  this window. Current source order and absence of waste thermal
  contacts are assumptions of this instrumentation.
- Actual EventLedger.append time includes validation and immutable JSON
  copying for maintenance events, excludes controller event-detail
  construction; all-append time includes other events too.
- 20 World, inventory and history serializations measured separately;
  actual byte sizes of inventory, retained history, maintenance projection
  and retained maintenance events, not inferred from live sample counts.
- No sum of overlapping timing categories, no precise retained-memory
  estimate or universal throughput claim. All measured values are
  observational shared CI timing, not thresholds.

## Lossless history alternatives

`scripts/maintenance-history-encoding.mjs` proposes an offline versioned
tuple encoding for maintenance events only. Each attempt stores owner,
budget, status, revision boundaries, failure code and source/result
IDs/masses/exact temperature in ordered tuples; reconstruct constant
water/liquid fields, redundant flattened created/retired arrays, lineage
owner and batch fields. Round-trip compares the entire original event
using deep equality, including both failure states. Unknown fields or
incompatible schema reject rather than disappear. No event ID, tick,
revision, cursor, failed attempt, source mass, result mass or exact
temperature omitted from reconstructed data. Not installed in production.

Compare complete unmodified JSON event archive, compact maintenance
tuples with unchanged other events, lossless gzip of archive and complete
World JSON, and hot tail + gzip cold prefix. The cold prefix and hot
tail must round-trip the entire event stream exactly. This comparison
includes all published events captured externally, even if production
ledger evicts them. Encoded bytes and encode/decode elapsed time do not
establish retained memory or durable persistence costs. Gzip size is
storage/transmission size, not the live World snapshot size. This
experimental archive is bounded by benchmark duration only; no
unbounded historical memory in a production recommendation.

For independent physical reconstruction, maintenance events alone are
not sufficient: preserve a trusted paired checkpoint, actual chronological
consumption/turnover requests and committed receipts (including zero
movement/time), other inventory operations and heat endpoint evidence,
maintenance requests/protected IDs and committed/failure receipts, and
a contiguous publication/event sequence. The observer demonstrates
physical journal reconstruction; full World restore and autonomous
decision replay from historical event data are out of scope. A small
ledger without an archive loses historical reconstruction evidence,
even though the actual recent ledger remains valid. A digest verifies
matching data but is not a replacement for missing operations.

## Recommendation and limitations

Retain conservative opt-in default pending measured long-run evidence;
avoid routine eager scheduling solely to minimize live count. Keep
separate budgets for attempts/combines, bytes per receipt/chunk and
retention horizon. Prefer lossless versioned archive compression and
bounded hot ledger with durable ordered cold chunks plus periodic
paired checkpoints and explicit failure records. Retain existing
adjacent audits and add independent verification at actual maintenance
boundary; never erase evidence or average temperatures. Validate exact
round-trip, revision continuity and replay at checkpoint boundaries before
changing production history schema. Separate observer archive and live
gameplay history; do not expose hidden knowledge or repurpose historical
IDs as live handles. Profile archival I/O, memory and crash consistency
before implementation. Current implementation keeps every production
event and existing retention policy exactly unchanged. No full World
restore, no new thermal/chemistry/waste-treatment rule and no retained
memory claim.

## Sprint 010 preliminary-review correction and historical measurement provenance

Architecture independently identified the syntax failure at reviewed head
df41a6938f4283db5e94c8f8ec53545584a413db, CI 46789006158
(526/527, integrated test file failed to load). The journal insertion
contained 21 literal escaped newline sequences on a line beginning with
a comment. This hid both replayJournal and auditCompletedWorld's
declaration, leaving an illegal top-level return. Do not treat that
reviewed head as tested or mergeable. The earlier successful
[46788214565](https://github.com/botsie02-lgtm/gaia/actions/runs/46788214565)
capture at 0abcf59 (531/531) preceded the broken insertion. Its real
adjacent transaction/maintenance evidence and performance data remain
historical measurements; it did not execute the later journal replay or
refined eligibility profiler.

Actual source newlines and function boundaries restored in e6b403f.
The branch incorporates c47fde4d8d9d84dc278bfa372c80eb8e4d75b74c
(PRs #56/#58/#60 merged) with merge 1b511c1; no production paths edited
by this branch. A CI-only syntax gate in 5f43c06 checks the three new
scripts and two test files with node --check before npm test. CI
46793553277 verified that gate before running the suite. Local git
access was blocked by DNS; the exact repository sources are verified
through GitHub CI rather than claiming local execution. GitHub's
connector does not list push-only main runs; combined suite verification
is on the feature branch including the exact merged main. The earlier
PR #60 CI 46788559576 passed 536/536 against bab2e30, not the final
combined c47fde4 baseline.

The historical extended capture (0abcf59, CI 46788214565) had these
actual long-workload observations. One measured raw repeat after warmup,
separate instrumentation, unchanged physical rules and finite resources.

| Scenario | Policy | Live/waste | Pairs/batches | Revision | World JSON B | Inventory JSON B | History JSON B |
|---|---|---:|---:|---:|---:|---:|---:|
| thermal 400 | off | 2047/1680 | 0/0 | 5076 | 2141409 | 247430 | 1759521 |
| thermal 400 | eager | 381/14 | 1666/769 | 5845 | 2578374 | 43883 | 2398953 |
| thermal 400 | conservative | 401/34 | 1646/267 | 5343 | 2400958 | 46462 | 2218723 |
| mixed 600 | off | 2644/2198 | 0/0 | 7301 | 3016495 | 320246 | 2464700 |
| mixed 600 | eager | 471/25 | 2173/1093 | 8394 | 3625847 | 54624 | 3336488 |
| mixed 600 | conservative | 551/105 | 2093/360 | 7661 | 3361878 | 64523 | 3058336 |

| Scenario | Policy | Raw step ms | Scheduler ms | Maintenance append ms | Raw 20 snapshots ms |
|---|---|---:|---:|---:|---:|
| thermal 400 | off | 1023.082 | 0 | 0 | 116.505 |
| thermal 400 | eager | 974.081 | 14.601 | 13.434 | 137.036 |
| thermal 400 | conservative | 998.925 | 11.615 | 9.685 | 240.069 |
| mixed 600 | off | 2886.200 | 0 | 0 | 315.151 |
| mixed 600 | eager | 2557.076 | 23.078 | 19.056 | 420.283 |
| mixed 600 | conservative | 2850.793 | 14.034 | 12.520 | 380.278 |

Historical maintenance payload original/packed bytes: thermal eager
637718/164709, conservative 458364/116657; mixed eager 869464/226008,
conservative 592358/151205. All-event gzip sizes thermal off/eager/
conservative 223250/295222/283535 B; mixed 336185/431777/412854 B.
Exact round-trip comparison, no production history changes.
All twelve historical benchmark arms had exact material mass and
zero compensated sensible energy discrepancy; long per-schedule
full snapshot digests:
- thermal off e9e3be861fd31aaeb35b00fe82424fac4043bc77b52c5606a0acca69b4e6aa7f
- thermal eager dd882d03c26edb3cc91c1d82bf91ff510cfae39a11a28a30f84f955064bb21bc
- thermal conservative bcba269d18c789bcd61ef04ce446cc1041694aac3b29232a5f04f87865828392
- mixed off fef0b4d05978a109c1e94143b64c85442d667049cdbb127d6fe23cc198bdcd11
- mixed eager 755254116e164cfc0d7b18fe2eb7d042fe49b207b056b748520c2c02e137ee65
- mixed conservative b86fbf7a0ba653a9d2b1616b4cb523ca963525f482251248bf17d05cc34e1353

The repaired observer explicitly returns the reconstructed inventory;
the mixed fixture replays a detached clone of the actual operation
journal, verifies equality with actual final inventory and logs both
SHA-256 fingerprints, revision, allocation cursor, sample count, mass
and compensated energy residual. The partial-failure fixture also
compares reconstruction against the actual committed prefix.

Scope remains version-1 six-material World inventory, without reference
chemistry account or composite records. The new solution mode is
deliberately separate: a real isolated dissolution creates a composite
sample; legacy snapshot access, replay and totals reject the incompatible
schema. A forged version-1 wrapper containing composite records also
rejects. The test checks the actual solution snapshot remains unchanged,
and normal version-1 World replay still works. No solution physics or
production maintenance/consumption changes. Do not claim the legacy
auditor can audit composite chemistry. The final CI report in PR #55
identifies the actual tested revision and fresh measurements; historical
timings above are not relabeled as final-head results.
