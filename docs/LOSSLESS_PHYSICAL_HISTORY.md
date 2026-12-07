# Lossless physical history architecture — isolated Sprint 011 experiment

Base 60c13414c5fec4b02c17ff03fbeee204f54ea3b5, PR #55 merged at that
commit. Verified CI [46802040542](https://github.com/botsie02-lgtm/gaia/actions/runs/46802040542):
580/580 tests, no failures/skips/cancellations, TypeScript and build.
Prior assignment was blocked on PR #55; this branch starts only after
integration. All new code is Node-only diagnostics outside src/sim;
no production authority, event ledger, retention or existing audit edits.

## Contract and reconstruction

Four independent, ordered streams contain the complete original published
events (including evicted events), inventory transactions (including actual
operation order, receipt, observed thermal endpoints or failed attempt),
actual consumption/turnover/time calls with zero-based half-open transaction
positions, and maintenance phases with actual request, receipt and
transaction ranges. The merged adjacent observer captures and independently
audits all these operations. No fabricated events from final state. Event
ID order and transaction order are preserved separately; cross references
tie physical events to actual authority revisions, movements and phases.
This is not a total ordering of all World internal calls or an autonomous
decision replay.

Each chunk envelope has version 1, stream ID, stream kind, zero-based chunk
index, inclusive one-based first/last record range, count, inclusive tick
bounds, preceding chunk hash, codec, raw and encoded byte counts and
SHA-256 fingerprints. Events use their actual IDs; other streams use
record positions. Stream manifest binds every ordered chunk header and
terminal hash plus exact count, retention configuration and codec. Evidence
manifest binds all four stream roots and actual initial/midpoint/final
checkpoint hashes. Roots are supplied by a trusted caller; checksums detect
damage, substitution and discontinuity against that root, not a malicious
writer who can replace the root. Canonical structural hashes order JSON
object keys, not arrays; payload hashes cover actual encoded/raw bytes.
Full event content is compared by structural equality, not property order.
Unknown schema and lossy tuple representation fail closed. No encryption,
authentication, durable write, concurrent access or crash recovery claim.

Cold codecs plain JSON, gzip or merged maintenance tuple encoding plus
gzip. Hot tail is uncompressed JSON payload in chunks, all records retained.
Base64 envelope overhead included in measured archive JSON bytes. Raw
chunk maximum 8 MiB; compressed limit 8 MiB + 65536 bytes; max 1024
records per chunk and max 1024 hot records. Oversized chunks reject rather
than silently discard; no whole-archive byte budget or streaming disk
reader. Gzip output bounded on decode. Count budgets alone do not bound
object payload sizes or heap. Hot chunks can split across multiple
envelopes. Archive verification decodes every chunk and clones the archive;
queries thereafter skip verified nonoverlapping tick ranges and decode
relevant chunks with no cache. The experiment retains full test-run data
and is not itself a bounded-memory runtime implementation.

Checkpoint records actual paired version-1 inventory/consumption snapshots,
registry, tick and phase, actual maintenance config/projection/cursor,
failure marker if present, event capacity/next ID and retained-suffix
digest, and four journal positions. Initial, midpoint and end snapshots
are actual independent Worlds following same deterministic input; prefix
evidence must match. Restore detached physical inventory and consumption
authority via their existing restore APIs, compare exact snapshots and
inspect paired nutrition boundary. Restore ledger from the archived
prefix suffix with original capacity/sequence. Restore standalone
maintenance scheduler cursor only at ready boundaries; failed checkpoints
are forensic and never restartable. A complete World controller is not
restored. Scope is the existing six-material inventory, no composite
solution, reference chemistry, fine solvent transport or new chemistry.

Independent replay from initial checkpoint uses existing replayJournal to
reconstruct the final physical registry from decoded actual transaction
evidence; no production planner/solver invoked. Heat reconstruction uses
observed endpoints and checks energy/immutable fields, not an independent
heat solver. Full replay must match actual terminal checkpoint including
revision, next ID, every sample and mass/temperature/owner/phase; prefix
replay must match actual midpoint, then suffix replay must match final.
Historical retired IDs remain in past evidence, not aliases; verify absent
in final live inventory. Verify ordered actual calls and phase ranges,
actual successful prefix and failure record, lineage and consumption
event links. Paired physiology checkpoint restoration is exact; independent
full physiology replay is not implemented. Existing adjacent auditors
establish conservation and physiology at capture. No complete World
restoration, persistent reservation reconstruction or arbitrary rollback.

## Reproduction and measurement

Run Node >=22.12:
    npm ci
    node --check scripts/physical-history-chunks.mjs
    node --check scripts/physical-history-evidence.mjs
    node --check scripts/benchmark-physical-history.mjs
    node --check tests/lossless-physical-history.test.mjs
    npx tsc -p tsconfig.sim.json
    node --test tests/lossless-physical-history.test.mjs
    npm test
    npm run typecheck
    npm run build

Compare all 12 actual merged workload fixtures against the exact World
SHA-256 from CI 46802040542 (thermal 40/400, mixed recovery 100/600,
off/eager/conservative; same seed, rate, finite resources, thermal policy).
Full history capture uses actual append return values; no independent
physical observer inside these longer event-only storage experiments.
The merged suite separately repeats its integrated performance workload.
Long runs compare cold chunk/hot capacities 64/64 gzip, 128/128 tuple-gzip,
512/256 tuple-gzip, 128/128 JSON. Short runs use 128/128 tuple-gzip.
Actual complete event content equality is required, no event discarded.
Reference prior merged mixed-long eager inventory 54624 B vs disabled
320246 B, World 3625847 B vs 3016495 B, maintenance payload 869464 B vs
226008 B tuple encoded. These are prior measurements, not claimed new
archive results. New capture prints GAIA_PHYSICAL_HISTORY_EVENTS.

Full paired evidence experiments use shorter independently audited thermal
24 and mixed 36 tick runs, midpoints 12 and 16, actual hot World capacity
16 to exercise eviction. Compare 3 archive settings, not only events.
Separate partial failure actual second owner combine rejection, protected
sample fixture, corrupted evidence and checkpoint rejection. Full journal
replay measured independently from decode, restore and reference checks.
GAIA_PHYSICAL_HISTORY_EVIDENCE logs counts, exact digests, mass, energy,
checkpoint bytes, per-stream archive bytes and timing. One measured
execution per setting (not a statistically controlled benchmark).
Event archive timings distinguish encoding/JSON, compression,
decompression, decode/validation, overall build/open, 20 range queries
and 20 in-memory linear filters. Query includes decompression and
validation of matching chunks; no universal improvement expected. Query
timing excludes initial full archive verification. Payload byte counts
exclude envelope/manifest; archive JSON bytes include both (and base64).
Full paired archive includes checkpoint copies and evidence; not directly
comparable to a retained World save without equivalent evidence. No
retained-memory, disk IO, network throughput or universal performance
claim. Deterministic roots and reconstructed state, not timing assertions.

## Eventual integration contract (recommendation only)

Architecture must explicitly define World/authority identity and version
compatibility, one chronological publication coordinator, quiescent
checkpoint boundary, complete actual operations and authority call
records, monotonic stream sequence and revision ranges. Persist and
verify checkpoint and chunk payload before publishing a manifest/root
atomically; durable commit protocol must couple physical commit with
journal and event publication (including crash during failed prefix).
Never mark a partially completed tick restartable. Keep immutable,
content-addressed historical chunks with a trusted manifest, bounded
hot cache and byte/retention budgets. Validate nonoverlapping ranges,
checkpoint anchor, schema/energy convention and cross-stream links at
open; missing evidence must be distinguishable from no events. Index
ranges only after integrity validation. Preserve original event fields,
retired IDs, actual receipt, operation/heat evidence, protection and
failure semantics. Never truncate required evidence just to shrink a
save. Archive I/O, durable atomic publication, actual bounded streaming
memory, adversarial trust, multiplayer authority and complete World
restore remain future work. Production World history unchanged.


## Architecture review correction and measured provenance

Reviewed head 7a742b2ffcf066b204296610e050560e226f1a32,
[CI 46808081137](https://github.com/botsie02-lgtm/gaia/actions/runs/46808081137),
job 143211048745: 583/584 passed; syntax passed, typecheck/build skipped.
Only the checkpoint test failed, at the assumption that the natural
24-tick thermal-enabled fixture necessarily has a committed heat
operation. Thermal contacts are only between registered stationary hub
or structure samples, skipping equal-temperature contacts. World
bootstrap starts with an empty hub; temperature differences in isolated
deposits do not create contact edges. No positive heat evidence was
established by that failing run. All 30 event storage rows and the
committed-prefix failure test passed and are real historical results.

The correction separates natural workload counts from a dedicated
positive thermal fixture: actual privileged movePhysical transfers one
wood and one stone unit from registered deposits into the hub before
the initial checkpoint, with configured 10 C and 40 C starting
temperatures. These pre-checkpoint transfers are initial-condition
construction, not fabricated in-journal events. Require an actual
unequal-temperature contact edge, actual successful heat operation,
two observed endpoints, nonzero signed receipt, convergence, sensible
energy conservation, matching thermal publication, full and midpoint
reconstruction, and rejection of tampered heat endpoints. Original
workloads, all archive settings, corruption and failure cases remain.
Natural thermal transaction and publication counts are logged separately
as GAIA_PHYSICAL_HISTORY_NATURAL_HEAT. Positive contact evidence is
logged as GAIA_PHYSICAL_HISTORY_POSITIVE_HEAT.

Merge main 3ae391f3c7494551de85fc73e3190769274dba1e (#74, all five
other Sprint 011 specialists). Explicit preflight before any observer
or tick rejects nonlegacy solution inventory (legacy snapshot access
fails closed for both isolated solution modes), reference-chemistry
account, non-six-material samples and enabled solventProvisioning.
Checkpoint restoration also rejects incompatible consumption state
before restoring authorities. Regression creates an actual candidate
composite dissolution and actual solvent-scheduling transfer, then
checks rejected capture leaves snapshots unchanged. No production
or existing audit changes. Both syntax gates and explicit typecheck
are preserved. Final-head verification and fresh measured results
are reported in PR #75, not inferred from the earlier failing run.

### Historical actual event archive measurements (reviewed CI)

30/30 rows below passed round-trip equality and exact original World
digest. Columns are bytes (original complete event array, complete
archive JSON including manifest/base64), then ms (encoding,
compression, decompression, decoding/validation, 20 range queries,
20 in-memory linear filters). Single-run timings, no throughput or heap
claim.

| Workload | Policy | Chunk/hot codec | Original B | Archive B | Encode ms | Compress ms | Decompress ms | Decode ms | Query 20 ms | Linear 20 ms |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| thermal-demo | off | 128/128 tuple-gzip-v1 | 310370 | 110796 | 1.05 | 1.52 | 0.43 | 5.76 | 48.97 | 0.66 |
| thermal-demo | eager | 128/128 tuple-gzip-v1 | 454520 | 148555 | 3.69 | 2.00 | 0.45 | 12.78 | 106.08 | 0.15 |
| thermal-demo | conservative | 128/128 tuple-gzip-v1 | 374059 | 131510 | 2.06 | 1.67 | 0.40 | 8.96 | 70.36 | 0.09 |
| mixed-recovery | off | 128/128 tuple-gzip-v1 | 645727 | 196854 | 1.34 | 2.43 | 0.54 | 7.92 | 29.99 | 0.52 |
| mixed-recovery | eager | 128/128 tuple-gzip-v1 | 923285 | 250409 | 7.17 | 4.65 | 0.99 | 26.06 | 91.86 | 0.23 |
| mixed-recovery | conservative | 128/128 tuple-gzip-v1 | 837337 | 291543 | 4.96 | 4.10 | 0.89 | 20.07 | 108.52 | 0.22 |
| thermal-long | off | 64/64 gzip-v1 | 1759463 | 453991 | 6.36 | 15.94 | 3.17 | 33.78 | 38.42 | 1.16 |
| thermal-long | off | 128/128 tuple-gzip-v1 | 1759463 | 477849 | 6.48 | 14.80 | 2.50 | 35.04 | 74.24 | 0.52 |
| thermal-long | off | 512/256 tuple-gzip-v1 | 1759463 | 542424 | 7.01 | 13.56 | 2.02 | 38.05 | 122.29 | 0.52 |
| thermal-long | off | 128/128 json-v1 | 1759463 | 1977297 | 6.63 | 0.00 | 0.01 | 33.42 | 80.86 | 0.54 |
| thermal-long | eager | 64/64 gzip-v1 | 2398895 | 565802 | 9.34 | 22.02 | 4.70 | 55.50 | 39.05 | 1.23 |
| thermal-long | eager | 128/128 tuple-gzip-v1 | 2398895 | 531370 | 22.59 | 18.14 | 3.58 | 69.85 | 80.04 | 0.57 |
| thermal-long | eager | 512/256 tuple-gzip-v1 | 2398895 | 615781 | 19.72 | 16.60 | 2.60 | 75.97 | 103.34 | 0.38 |
| thermal-long | eager | 128/128 json-v1 | 2398895 | 2690039 | 5.33 | 0.00 | 0.00 | 32.76 | 48.92 | 0.34 |
| thermal-long | conservative | 64/64 gzip-v1 | 2218665 | 537688 | 6.06 | 14.99 | 2.71 | 29.97 | 23.13 | 0.31 |
| thermal-long | conservative | 128/128 tuple-gzip-v1 | 2218665 | 525946 | 9.01 | 12.86 | 2.17 | 35.15 | 49.69 | 0.39 |
| thermal-long | conservative | 512/256 tuple-gzip-v1 | 2218665 | 642336 | 8.42 | 11.49 | 1.78 | 34.16 | 111.63 | 0.36 |
| thermal-long | conservative | 128/128 json-v1 | 2218665 | 2485967 | 5.20 | 0.00 | 0.00 | 31.22 | 47.59 | 0.93 |
| mixed-long | off | 64/64 gzip-v1 | 2464642 | 591758 | 8.81 | 24.65 | 4.53 | 47.43 | 43.07 | 0.73 |
| mixed-long | off | 128/128 tuple-gzip-v1 | 2464642 | 580518 | 9.42 | 24.45 | 4.12 | 52.15 | 33.71 | 0.73 |
| mixed-long | off | 512/256 tuple-gzip-v1 | 2464642 | 622943 | 9.46 | 22.93 | 3.07 | 35.33 | 42.16 | 0.44 |
| mixed-long | off | 128/128 json-v1 | 2464642 | 2765555 | 6.14 | 0.00 | 0.00 | 29.02 | 20.72 | 0.46 |
| mixed-long | eager | 64/64 gzip-v1 | 3336430 | 758860 | 7.88 | 24.56 | 4.80 | 51.49 | 49.18 | 1.37 |
| mixed-long | eager | 128/128 tuple-gzip-v1 | 3336430 | 682524 | 25.54 | 26.83 | 3.63 | 53.66 | 31.45 | 0.47 |
| mixed-long | eager | 512/256 tuple-gzip-v1 | 3336430 | 750130 | 16.85 | 22.47 | 3.97 | 55.87 | 68.59 | 0.49 |
| mixed-long | eager | 128/128 json-v1 | 3336430 | 3736987 | 7.56 | 0.00 | 0.00 | 53.39 | 32.43 | 0.94 |
| mixed-long | conservative | 64/64 gzip-v1 | 3058278 | 713179 | 12.30 | 30.34 | 5.73 | 66.03 | 53.68 | 0.71 |
| mixed-long | conservative | 128/128 tuple-gzip-v1 | 3058278 | 660298 | 21.35 | 27.66 | 4.58 | 77.77 | 50.57 | 0.75 |
| mixed-long | conservative | 512/256 tuple-gzip-v1 | 3058278 | 718109 | 23.08 | 26.48 | 3.96 | 83.65 | 102.44 | 0.78 |
| mixed-long | conservative | 128/128 json-v1 | 3058278 | 3422923 | 12.61 | 0.00 | 0.00 | 68.71 | 51.88 | 0.74 |

For mixed 600 eager, 128/128 tuple-gzip archive is 682524 B versus
3336430 B original complete event array (~79.5% smaller); 64/64
gzip is 758860 B and 512/256 tuple-gzip is 750130 B. JSON envelope
without compression increases bytes. Larger hot tails can cost more
than the compression gain. These configurations change both chunk
and hot sizes (not an isolated causal comparison). Range decoding
includes integrity/schema checks and is slower here than in-memory
linear filtering; a bounded validated cache/index and actual disk
I/O study are necessary before production.

Reviewed run's successful actual partial-failure evidence (4 ticks,
71 events, 72 transactions including 1 failed, 126 calls, 1 phase):
archive 236728 B vs 213122 B captured raw; 65830 B checkpoint bundle,
event/transaction/call/phase stream sizes 41006/23825/102525/2923 B.
This fixture fits mostly into uncompressed hot storage. Actual final
inventory revision 71, next ID 209, live 204, historical retired 4,
mass wood 954 kg, stone 726 kg, water 20 kg; energy residual 0 J.
Fingerprint 39b4da2d734efc49ab5ed4bd8f68eda9006689a6e423c63ed48b8970a7fc8a7d.
Build 4.28 ms, open 14.73 ms, restore 6.73 ms, reference check
0.33 ms, independent replay 3.58 ms. The failed thermal/checkpoint
test did not provide the remaining paired-evidence measurement rows;
these must be retrieved from corrected CI rather than attributed to
this historical run.
