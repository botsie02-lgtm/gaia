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
