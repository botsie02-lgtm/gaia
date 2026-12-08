# Sprint 014 — Performance finalisation: compact cognitive wire state and unified history

Architecture V3 review only. PR #97 reviewed head
2ba3198d59793d87bac2f67bb2b394f40fa796e8. Actual PR CI 47972795772,
job 147162787022 independently inspected: 721/721 tests, zero fail/skip/
cancel/todo, both syntax gates, TypeScript and build passed. Original
assigned main 0f39bbcb86194bc7749653ba2a1fc169c2fef70a retained as branch
ancestor. No imports from unmerged specialist branches. No production
changes. Final-head CI separate from reviewed CI.

## Compact state decision

Retain 8 KiB ordinary median target and 32 KiB hard per-owner serialized
cap. Compare versioned numeric tuples with the exact existing synthetic
object fixture; do not remove any topic, evidence, pending, chronology,
loss window, provenance field or quota. No runtime data structure change.
A binary fixed-width representation might reduce parse/size costs further
but would require explicit endian, width and overflow specifications and
new validation; not implemented because tuple savings suffice for the
tested fixture and binary/runtime changes introduce independent tradeoffs.

scripts/compact-cognitive-budget.mjs encodes [formatTag,version,stateTuple]
in canonical UTF-8 JSON with a fixed field order, nested topic/evidence/
active/pending/receipt tuples, and all arrays in their original order.
State version, config version, world scope and owner identity remain
explicit, not inferred from file position. Every field including literal
zero/null fields and duplicate origin evidence is retained. No omitted
defaults, implicit reference rebinding, lossy number conversion, changed
eviction, hidden lifetime map or dropped evidence. Closed synthetic shape,
exact tuple arity, numeric bounds, canonical byte check and 32768-byte
decode/encode cap; decode is structural validation, not semantic authority.
RestoreTuple delegates to original fixture-specific replay validator after
expanding the tuple. A production decoder must validate actual scope,
immutable config digest, typed context, semantic pending/censoring
invariants and source provenance; fixture restore regenerates known
synthetic inputs and is not a general-purpose restore or independent
policy oracle. Tuple v1 is not a reserved ICCC version. Unknown shapes,
versions and unsupported literal values reject, not silently normalize.
Use explicit migration to any later approved schema.

New tests preserve active/pending origin and receipt at tick 80,
50 forced topic admissions while protecting pending topic and quota,
exact continuation through tick 160, reordered object keys, wrong
owner/tick/sequence/chronology, unknown version, truncated/noncanonical/
oversized tuple, bad shape, number overflow and unknown fields. All 18
population checkpoint digests pinned to reviewed object fixture. Local
standalone regression suite 3/3 passed in Node 22.16.0; test file imported
same local scripts with only relative import paths adapted for Git layout.
No full local repo test claim. Locally executed baseline Git blob
7f4f8c7fd447313165f3b45f51be843b292d7031 and compact script blob
f3965206c75646856ff2aaf5e2a0d7fc633f284c match committed source exactly.

## Measured synthetic matrix

Run each arm in separate Node 22.16.0 process:
    node --expose-gc scripts/compact-cognitive-budget.mjs 14 ordinary
Repeat 14/100/1000 ordinary/stress. Same actual fixture update trajectory
as reviewed run, same 200/600/1000 horizons, same owner IDs and inputs.
18/18 rows completed; every decoded object and all historical canonical
digests exactly equal; replay validation and 8-tick continuation both
codecs equal. First aggregate command timed out after 17 rows; reran entire
1000-owner stress arm separately, reporting only complete arm rows. One
measured fresh process per arm, no warmup or repeat distributions; results
are local standalone synthetic CPU costs only. The new CI regression
rechecks all 18 digests/caps without a timing requirement.

O=ordinary (8 topics, saturated evidence ring), S=stress (96-key churn,
32 retained topics). B=bytes, sums exclude population envelope and
physical history, object/tuple comparison uses exactly same information.

|Owners|Mode|Ticks|Median object/tuple B|Tuple p95/max B|Total object/tuple B|Reduction|
|--:|:--:|--:|--:|--:|--:|--:|
|14|O|200|13765/2889|2954/2954|193035/40771|78.9%|
|14|O|600|13767/2891|2956/2956|193063/40799|78.9%|
|14|O|1000|13809/2933|2998/2998|193644/41380|78.6%|
|14|S|200|20166/4658|4723/4723|282639/65527|76.8%|
|14|S|600|20203/4695|4760/4760|283157/66045|76.7%|
|14|S|1000|20279/4771|4835/4835|284212/67100|76.4%|
|100|O|200|13830/2954|2954/3019|1382480/294880|78.7%|
|100|O|600|13832/2956|2956/3021|1382680/295080|78.7%|
|100|O|1000|13873/2997|2998/3063|1386830/299230|78.4%|
|100|S|200|20235/4727|4739/4787|2023153/472353|76.7%|
|100|S|600|20272/4764|4776/4824|2026853/476053|76.5%|
|100|S|1000|20350/4842|4857/4900|2034551/483751|76.2%|
|1000|O|200|13895/3019|3019/3084|13888045/3012045|78.3%|
|1000|O|600|13897/3021|3021/3086|13890045/3014045|78.3%|
|1000|O|1000|13938/3062|3063/3128|13931545/3055545|78.1%|
|1000|S|200|20297/4789|4804/4853|20294779/4786779|76.4%|
|1000|S|600|20335/4827|4841/4897|20331869/4823869|76.3%|
|1000|S|1000|20414/4906|4921/4981|20408866/4900866|76.0%|

All ordinary medians below 8192 bytes; all observed maximum states below
32768 bytes, largest 4981 B. This establishes only the existing abbreviated
synthetic schema, not full future ICCC state capacity or typicality.
Checkpoint digests identical in all 18 cases; final 1000 stress digest
007d4e172b362e6a414dfdf36048cd84f81534ce3dd5e2f896456ec55d14bd00.

Timing and heap: update wall/CPU ms is shared unchanged live object
representation across both codecs. Tick p95 in interval (200/400/400
ticks). Heap columns MiB: after update explicit GC / sampled update
peak / sampled update RSS peak. Sample every 10 ticks; not true high-water,
not isolated retained-state size, and includes previous checkpoint
allocations still retained by engine or live benchmark locals. Codec
phase heap/RSS sampled before/after encode/decode/restore in raw JSONL.
Codec times population wall ms, object/tuple. Plain JSON parse baseline
is not schema validation equivalent to tuple decoder; both subsequently
run same full fixture replay check. Replay-restore includes revalidation
from initial inputs, not plain deserialize time. Order reversed at 600
ticks; no statistical runtime speed claim.

|N|Mode|Ticks|Update wall/CPU ms|p95 tick ms|Heap/peak/RSS MiB|Encode ms O/T|Decode ms O/T|Replay-restore ms O/T|
|--:|:--:|--:|--:|--:|--:|--:|--:|--:|
|14|O|200|12.66/30.14|0.108|4.6/5.3/32.0|6.00/3.78|0.65/4.86|8.42/16.04|
|14|O|600|6.22/10.91|0.022|5.4/8.6/43.8|2.23/3.05|0.46/3.82|10.90/10.89|
|14|O|1000|3.00/3.49|0.007|5.5/8.3/43.7|1.98/2.44|0.64/2.49|9.77/18.06|
|14|S|200|20.07/26.75|0.390|4.8/6.8/34.7|5.75/6.18|0.87/6.74|16.29/30.51|
|14|S|600|18.88/21.62|0.075|6.2/13.9/54.1|2.99/4.31|0.80/4.98|31.15/34.88|
|14|S|1000|23.71/45.17|0.111|6.2/13.6/57.3|4.51/2.36|0.95/4.04|47.88/58.15|
|100|O|200|25.22/46.93|0.265|5.7/9.6/40.0|17.59/11.06|3.40/22.62|36.07/65.10|
|100|O|600|25.07/41.46|0.113|10.3/26.1/80.5|12.61/10.52|3.21/14.24|43.62/72.62|
|100|O|1000|24.92/45.00|0.133|10.9/26.5/83.1|15.62/7.12|3.18/15.21|49.50/76.07|
|100|S|200|74.52/118.48|0.873|7.1/20.2/58.1|30.12/17.32|5.78/31.73|85.88/138.10|
|100|S|600|133.37/178.87|0.492|15.5/34.6/90.6|21.94/20.56|6.54/26.78|168.42/228.06|
|100|S|1000|120.41/161.21|0.393|15.9/34.7/94.0|19.60/13.17|5.51/25.49|245.34/290.80|
|1000|O|200|157.04/262.68|2.598|16.8/35.5/86.4|142.94/88.99|34.71/171.51|374.35/686.09|
|1000|O|600|263.86/364.53|0.784|61.5/99.5/157.3|141.03/77.96|34.31/145.20|400.91/671.08|
|1000|O|1000|260.08/367.67|0.887|67.6/105.7/158.1|136.21/72.05|34.31/145.34|456.63/737.19|
|1000|S|200|756.96/1216.55|6.636|31.2/122.7/171.7|216.30/146.40|63.16/369.50|897.46/1355.32|
|1000|S|600|1444.18/1859.27|5.516|113.1/285.6/344.3|232.47/149.95|131.17/297.25|1819.42/2278.30|
|1000|S|1000|1277.34/1677.95|4.491|116.9/290.3/348.8|212.48/141.62|62.81/290.59|2519.74/3203.19|

Example 1000 stress final phase heap before/after encode/after decode/
after replay-restore: object 73.5/103.8/115.7/192.2 MiB; tuple
73.5/89.7/116.8/179.2 MiB. Transient checkpoint heap is workload and
GC dependent, not evidence of runtime state savings. Live object
representation unchanged; no measured separate runtime layout improvement.
At this horizon tuple encode faster than canonical object encode, tuple
decode slower than raw parse; full restore also slower. Recommend tuple
as candidate wire encoding only. Later separately measure packed live
typed arrays and true retained heap with fresh isolated arms, repeated
samples and real approved ICCC policy work. Do not conflate byte reduction
with CPU or heap improvement.

## Reviewed physical evidence and unified history handoff

Actual reviewed CI 47972795772: legacy prospective two-delta archive 3078 B,
created IDs 10/11, retired 2/1/4, exact reconstructed endpoint digest
468225c0d86af53c1f455c15fd45612add6804da6f371eaf46afa441de452d85.
This was legacy flat prospective staging, not the new nested schema or
actual dissolution. Actual pure-solvent ready fixture 6 transactions,
84 calls, 6 events, revision 10, allocator 146, two positive provisions.
Postcommit event-fault fixture 2 transactions, 2 calls, 1 event, revision 6,
allocator 142, one positive provision; reconstructs committed inventory
and paired consumption without fabricating event. No full World restore,
no durable publication claim.

Review exact Chemistry #92 head 9135506c27f9d17feb20f60d6a8b8e803affbb13,
World #94 fc9ff8304758733705139cb220173b7cbaf46f04 and QA #98
ab37681c030fa35e1a074f714d853fc79f540136, conditional on independent
final specialist acceptance. Retain existing legacy flat proposal and
archive kind, no aliases or relabeling. New unified scope is schemaVersion
2, prospective-unified-digestive-scope, one sorted pure/composite union,
one revision/cursor, explicit lifecycle and policy. New composite
schemaVersion 1, prospective-unified-digestive-composite, canonical owner
metabolism-digestive-lumen:<id>, sampleId, propertyModel and nested
AqueousComposition only: version, kind, phase, reference stamp, temperature
mC/pressure Pa, exact integer ng species keys water-liquid, sucrose-aqueous,
glucose-aqueous, fructose-aqueous (latter two zero for binary formation);
lineage crystalId/solventId/donorId/formedAtRevision. No duplicate aggregate
mass, flattened component aliases, separate component IDs or duplicate
stock. Legacy pure kg records retain original supported binary64 values.
Preserve donor temperatures as unrounded binary64 Celsius, including
subsequent formations on same donor. Canonical ng conversion only where
contract actually requires it; do not apply arbitrary one-kg bound.
Shared narrow settlement interface and exact movement tolerance remain
Physics/Chemistry acceptance dependencies.

Persist complete prospective witness, including request/policy, before/
after touched records, proposed revision/cursor, created/retired IDs,
exact atom ledger decimal strings, heat diagnostics and false/null
execution/committedRevision/authorizedHeatJ flags. Explicit prospective
journal domain must never be ingested as authoritative receipt. Recomputing
a proposal with the same planner is not independent actual reconstruction.
Future actual committed record must be distinct schema and include world/
lifecycle, authority and commit sequence, tick/phase/individual, exact
request including allocator expectation, actual touched before/after,
all operations and receipt, actual revisions and allocator, donor energy/
reference and actual stage cursor/interval, correlated event identities.
Independent QA must reconstruct from adjacent actual records, not trust
proposal totals. Check positive commit/no-op/rejection separately:
positive commit advances inventory revision and stage cursor, completed
no-op advances cursor only, rejected stage neither. Interleaved unrelated
World changes belong to the same global ordering. Preserve actual
formation-first lifecycle, freshly reread holdings before residual pure
transport, no bound water transport, no duplicate aggregate headroom,
no new biological relief. Never interpret speculative stage as commit.

Ticket history: World #94 exact key worldScope/agentId/plannedTick/
investigationSequence/canonical full request. Actual outcome/receipt
retained immediately after executor, before turnover/provisioning/
feedback; stage failure cannot erase actual prefix. Separate selected,
dispatched, committed-awaiting-observation, resolved/censored/interrupted
records. Next normal observation identity and endpoint match; forced
rest censors both predictors, matched move rejection labels local move
only; no manufactured source observation. Preserve adaptive/recovery
finalizer facts and actual pending identity; no repeated action on restore.
Synthetic compact codec does not implement these broader actual request
or observation schemas. Future wire version must include them and
re-measure. No production adapter or cognitive activation.

Storage gates: one bounded immutable archival publisher with reserved
payload before commit, actual receipt and exact failure provenance.
Record physical commit separately from event publication and cognitive
transition. Full cross-stream roots/positions and paired boundary
checkpoints; failed prefix forensic only. Backpressure/fail-stop instead
of truncation, disk-backed reference indexes, exact retired identity
and allocator history. QA review of bounded capture, version corruption,
reordered/omitted records, replay-prefix proof, intentional injected fault
vs observer assertion and actual independent elemental/capacity/thermal
reconstruction. No claim crash-safe transaction, production migration
or full World restoration. Do not use or disclose private QA holdout
inputs; custody is separate blocker.

Coordination via written PR handoff, not approval or merged dependency.
Full final-head npm test/typecheck/build required, expected 724 tests
against assigned baseline plus three new tests. Keep draft, no merge.
