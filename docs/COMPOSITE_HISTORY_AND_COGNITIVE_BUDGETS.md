# Sprint 014 — Composite history compatibility and ICCC budgets

Architecture V3 review only. Base 0f39bbcb86194bc7749653ba2a1fc169c2fef70a.
Independently verified main CI 47969075273 job 147150237708 exact checkout,
717/717 tests, zero failure/cancel/skip/todo, both syntax gates, TypeScript
and build passed. Required history/biology/QA documents and PR #90
(820b9ad65f3d011fea42314eb398287ab71931c7) and #91
(29f9269f4821ebd8bf338c229f8d1f9208a953c7) reviewed as proposals, not
authority or approval to implement ICCC. Production files unchanged.

## Physical history requirements

Existing legacy archive preflight rejects enabled solvent provisioning,
composites and reference accounts. Keep that rejection. QA's independent
solvent observer audits actual v1 pure inventory and paired consumption,
including actual movement receipts and postcommit failure; it materializes
arrays and its transaction records omit tick/phase/call ranges. Its
maintenance records are summaries rather than full request/receipt; fault
injected operations are not all retained in its transaction list. It
cannot be relabeled as a complete chronological archive or used as proof
of bounded capture. Preserve actual captured records exactly, including
absolute event IDs (bootstrap publications may predate the capture).
No synthetic event IDs, invented timestamps, or retrospective inferred
commit ordering. Future publication hook must capture actual requests
including rejected staged operations and precise errors, not merely
planned ops or aggregate reports.

Proposed production record contract (not a reserved schema version):

* World/lifecycle and authority ID, schema and reference convention,
  monotone global commit/publication order, tick, phase, individual,
  call/transaction/event identity and explicit transaction ranges.
* Expected and actual revisions, before/after allocator, ordered
  operations, exact committed receipt, rejected attempt reason and
  unchanged state fingerprint; distinct physical commit and event
  publication statuses. Never create a committed receipt for a proposal.
* One union holding per stable sample ID and owner. Pure records retain
  supported original mass/phase/temperature representation. Composite
  record has immutable species/component masses in integer ng and
  reference/pressure/temperature, no separately transferable component
  sample IDs or duplicated aggregate holding. Derive totals with exact
  integer accounting only where explicitly supported; never quantize
  arbitrary legacy float mass silently.
* Actual touched before/after holdings, allocated/retired IDs, ordered
  crystal remainder, whole solvent retirement, new composite identity,
  preserved donor identity and actual thermal endpoints/energy convention.
  Record subsequent composition, transport, split/combine or reaction
  lineage with component partition and all product identities. Unsupported
  operation/reference/schema fails closed, not silently skipped.
* Preserve complete provisioning/turnover interval and rate/carry cursor,
  exact body/free/bound/absorbed/waste/food ownership, selected source
  IDs, no-op vs committed movement, paired physiology and capacity
  state. Bound water is not free solvent; dissolved sucrose is not
  absorbed nutrition. No duplication of consumed pure matter.
* Checkpoint only at explicit ready boundary; failed partial prefix is
  forensic. Bind all stream roots/positions and actual event retention,
  allocator, union inventory, reference-energy account, physiology,
  interval cursors, scheduler/protected IDs, and in future cognitive
  state/config/pending identities. Independent reconstruction checks
  exact paired endpoint, elemental/component mass, energy and live vs
  historical IDs; restore ready authority pair is not World restoration.
  Resume only through separately approved controller/transaction protocol.

New isolated framed history probe uses one length-prefixed JSON record
(up to 4 MiB), scoped hash chain and caller-pinned terminal manifest
(count/bytes/root); rejects truncated, trailing, oversized or wrong-root
input. A reader verifies terminal integrity on exhaustion, so replay must
remain detached until then; no partial publication. File creation is
exclusive but not durable/atomic publication. No index, compression or
new production format is proposed: compare with existing linked chunk
architecture, whose immutable roots and validated range index remain
the preferred direction. Diagnostic reads/writes retain one frame;
input QA capture and full endpoint state remain materialized, so this
does not prove bounded full capture. Two tests exercise (a) actual
pure-solvent QA records and detached paired restoration, including an
actual postcommit event fault without fabricating the missing event,
(b) two actual calls to the merged *nonexecutable* composite proposal
planner; replay touched records independently rather than invoking it
during reconstruction, check exact components, allocation, donor heat
and lineage, midpoint/suffix and corrupted prefix. The second is a
hypothetical endpoint experiment, not a committed composite transaction.
No actual composite digestive commit exists on main.

Future bounded capture: reserve fixed payload space before a commit,
stream actual outcome records incrementally through one coordinator,
backpressure or fail-stop if storage unavailable. Separate hot buffer,
cold immutable authoritative evidence, active state and optional indexes.
Cross-stream verifier should use bounded disk-backed references rather
than full event arrays/retired-ID sets; monotonic allocator bounds new
IDs but not global lineage validation. Persist index as derived and
rebuildable. No lossy deletion; storage quota must stop admission or
archive to durable tier, not erase scientific records. Directory fsync,
durable trusted root, atomic commit with physical state, multi-writer
coordination, orphan recovery, retention policy and kill/power-loss
testing remain unresolved. No World restore or crash-safety claim.

## ICCC independent resource review

The PR #91 hard caps (32 topics, 64 evidence stamps, 64 region counters,
4 outcomes, 2x8 loss samples, 8 candidates, 1 active and 1 pending)
are reasonable provisional slot counts, not a runtime memory bound.
32 KiB per owner implies exact serialized maximum (without population
envelope): 14 = 458752 B, 100 = 3276800 B, 1000 = 32768000 B
(31.25 MiB). At 8 KiB target: 114688 / 819200 / 8192000 B. No
assumption that runtime JS object/GC overhead is proportional.
Input, candidate route traversal, temporary sorting and copy costs
must be measured separately; slot limits alone are insufficient.

Recommend closed numeric key and enum encodings, bounded integer widths
and schema/config digests, canonical stable sort independent of locale,
arrays preserving true chronological order. Compare readable JSON with
versioned tuple/column encoding, preserve all fields and decode strictly;
avoid arbitrary strings, hidden lifetime seen-sets or unbounded references.
Reject unknown versions, malformed numbers, duplicates, foreign owners,
out-of-order evidence, mismatched pending endpoint and stale ticket.
Topic eviction deterministic expired/resolved then last evidence then
canonical key, protect active/pending, embed bounded origin evidence.
Evidence ring loss is unknown, not evidence of novelty; no global exact
seen set and no reset of quotas or monotonic ticket sequence on eviction.
Pending identity must bind world/owner, investigation sequence, actual
request/commit/receipt ID, tick, evidence and expected observation;
distinguish request, committed-awaiting-observation, censored/interrupted,
resolved. Consume actual feedback once; restart must never repeat a
committed physical action. Plan/execute boundary and survival veto
remain under World/Biology; no cognitive activation or new adapter here.

Cognitive active state eviction is distinct from archival retention.
Persist necessary actual input, ticket, outcome and state transition
evidence with independent roots and bounded publication; do not make
physical history readable by an individual merely because it is archived.
Keep required evidence to reconstruct accepted cognitive transitions,
including archived references/tombstone meaning. Do not replace complete
physical records with cognitive summaries or delete physical records to
satisfy a cognitive memory target. No collective global store or network.

## Actual standalone synthetic benchmark

scripts/cognitive-budget-probe.mjs, git blob
7f4f8c7fd447313165f3b45f51be843b292d7031 (verified identical local and
committed blob). Executed Node v22.16.0, x86_64 AMD EPYC 9V74 container,
5 visible CPUs. Six separate processes, each 200/600/1000 cumulative
ticks, ordinary 8 topics and saturated 64-evidence ring vs 96-key churn
with 32 retained topics. One synthetic observation and topic update per
owner/tick; one scripted pending ticket every 16 ticks, reconciled next
tick. Includes actual synthetic allocation/eviction, loss-window shifts,
canonical snapshots, deterministic replay-validation and eight-tick
continuation. Not ICCC policy/prediction, local graph search, actual
agent learning, actual World or real population simulation. Ordinary
here means 8 topics with saturated evidence ring, not measured typical
future workload. Diagnostic schema uses abbreviated numeric keys/enums,
not full approved schema; no full uint16 domain, config digest or
independent policy oracle. Restore regenerates fixture trajectory using
same update function; its time includes fixture replay, not plain
deserialization performance. No wall-clock driven decisions.

Measured rows: N / mode (O ordinary, S stress) / cumulative horizon /
median and p95 and max serialized owner bytes / summed owner bytes /
interval wall ms / CPU ms / p95 tick ms / sampled heap peak MiB /
RSS peak MiB / encode ms / fixture replay-restore ms.

|N|mode|ticks|p50/p95/max B|total B|wall|CPU|p95 tick|heap|RSS|encode|restore|
|--:|:--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|
|14|O|200|13765/13830/13830|193035|13.25|28.54|0.100|5.7|29.7|10.69|9.44|
|14|O|600|13767/13832/13832|193063|6.97|9.84|0.027|7.6|35.9|4.23|15.66|
|14|O|1000|13809/13874/13874|193644|5.42|10.42|0.016|10.2|43.7|2.25|6.97|
|14|S|200|20166/20231/20231|282639|17.26|25.20|0.308|6.8|34.0|4.86|19.21|
|14|S|600|20203/20268/20268|283157|29.55|55.99|0.123|10.7|43.5|3.69|34.08|
|14|S|1000|20279/20343/20343|284212|18.08|19.19|0.072|15.5|52.2|2.69|35.80|
|100|O|200|13830/13830/13895|1382480|37.07|60.65|0.439|9.8|37.8|27.11|62.87|
|100|O|600|13832/13832/13897|1382680|31.62|49.63|0.183|19.7|56.2|16.81|65.31|
|100|O|1000|13873/13874/13939|1386830|27.12|42.94|0.108|31.5|82.8|16.34|49.54|
|100|S|200|20235/20247/20295|2023153|82.63|136.62|1.014|22.1|56.8|33.78|84.30|
|100|S|600|20272/20284/20332|2026853|160.33|217.36|0.628|31.5|80.8|20.95|176.60|
|100|S|1000|20350/20365/20408|2034551|144.55|199.35|0.796|45.4|101.6|20.80|254.50|
|1000|O|200|13895/13895/13960|13888045|140.31|230.40|2.268|31.7|80.4|153.29|348.35|
|1000|O|600|13897/13897/13962|13890045|316.02|437.27|2.589|94.4|145.4|137.74|393.16|
|1000|O|1000|13938/13939/14004|13931545|284.19|441.44|1.180|101.8|161.0|152.01|480.18|
|1000|S|200|20297/20312/20361|20294779|639.38|910.42|5.362|123.4|171.0|247.08|867.04|
|1000|S|600|20335/20349/20405|20331869|1494.55|1998.81|6.001|212.0|272.4|276.88|1943.62|
|1000|S|1000|20414/20429/20489|20408866|1528.95|2045.33|6.309|281.8|332.0|233.65|2667.08|

All 18 actual standalone rows completed and exact continuation assertions
passed. Stress eviction counts at 1000 ticks 13552/96800/968000;
ordinary 0. Standalone pending checkpoint identity, foreign owner/scope,
altered ticket, duplicate topic, reordered evidence, protected topic and
quota preservation checks passed. All rows under 32 KiB but ordinary
medians FAIL 8 KiB target (about 13.6 KiB at 1000 owners). Do not waive
target: prototype a compact representation and compare byte equivalence,
state heap and access costs. 1000 stress final digest
007d4e172b362e6a414dfdf36048cd84f81534ce3dd5e2f896456ec55d14bd00.
Peak sampled heap (every ten ticks, includes prior checkpoint allocations
and GC lag) is not retained heap nor true high-water mark, excludes
native/OS caches; RSS sampled separately. Snapshot encoding/restoration
outside interval timing and heap sampling, so those phases can peak higher.
One process per arm, no warmups/repeats; CPU includes runtime/GC threads,
timing intervals 200/400/400 ticks, not cumulative. No scaling guarantee.

## Reproduction and acceptance gates

npm ci; npm test; npm run typecheck; npm run build. Standalone:
node scripts/cognitive-budget-probe.mjs 14 ordinary (repeat 100 and
1000, ordinary and stress); tests run all 18 rows. Syntax checks
node --check for both new scripts/tests. GitHub CI is required for
actual physical test execution; container DNS prevents full checkout.
Do not claim physical experiment passed from standalone synthetic results.
Future real ICCC benchmark after approval: paired disabled/shadow/active
arms using identical permitted input and seeds; 14/100/1000 owners at
200/600/1000 ticks, cold start, normal, saturated, churn, all-candidate
and max permitted 64 input/64 nodes/256 edges; independent oracle and
exact checkpoint/feedback continuation at pending/interrupted/expired
and rejected commit. Three warmups plus five measured fresh processes
per arm, report wall/CPU p50/p95/max, RSS/heap sampled and retained
after GC in diagnostic-only process, GC and serialization/checkpoint
phase peaks, byte totals, actual work counts, evidence publication cost,
disabled delta, distributions and all failures. Never use time as
policy input or claim synthetic CPU as actual integrated overhead.
No numerical CPU target yet approved. Architecture review and QA
independent verification required; no production migration or activation.
