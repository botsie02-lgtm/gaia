# Bounded streaming physical history — Sprint 013 diagnostic candidate

Base 948d446fda8cb271f51b28f18931a7dc77c195ea. Main CI 47743831253 was
observed running during preparation; do not infer success. PRs #55 and #75
are merged. Prior 3,336,430 -> 682,524 byte measurement was archive JSON
for a specific 600-tick mixed eager event workload, not a runtime claim.

## Design and scope

The predecessor buildStream requires a complete array, copies it, creates
all chunks and a manifest with every header; openStream decodes all rows
and clones the archive. The paired auditor also accumulates transactions,
calls, events and phases. These are separate memory costs.

New scripts/bounded-streaming-physical-history.mjs is Node-only, outside
production retention. It reuses the existing chunk encoder/decoder and
schema checks. The caller must run assertHistoryScope before observing the
actual legacy six-material inventory/consumption authority. The format
explicitly rejects other scope labels; a scope label is not proof that an
untrusted producer supplied real records. Existing composite and enabled
digestive-solvent preflight restrictions remain.

Writer: bounded record count and serialized raw bytes in pending buffer,
detached JSON records, ordered ticks and event positions, existing codec
limits. A record exceeding the configured byte budget rejects; no splitting
a physical transaction or discarding evidence. Serializing one caller-owned
record can allocate before its size is known; these are payload bounds,
not a process heap ceiling. Chunk files and one manifest node per published
chunk are immutable content-addressed objects. A node binds the previous
manifest root, current chunk hash, stream identity, scope, count, tick and
codec/limits. Each flush returns the next root; old roots remain usable.
Temporary file write and fsync, then exclusive hard link, then manifest
publication. No mutable latest-root file. Failed flush poisons the writer;
an interrupted publication can leave unreachable objects, not a new
trusted prefix. Caller must retain previous trusted root externally.

Reader: validate every node and chunk backwards from a caller-pinned
root, verify index/count/chronology/previous chunk, schema and payload
hashes, and write fixed-width 64-byte manifest addresses into a private
scratch index. Query iterates forward by position or tick range, validates
each accessed node/chunk against its indexed hash, yields records rather
than building an unbounded result. No retained decoded cache. The index is
O(chunks) disk, O(1) index memory; query currently scans manifest nodes
linearly and decodes matching chunks plus at most a boundary chunk.
Consumers who spread an iterator allocate the result; concurrent
iterators each retain a chunk. Disk-backed scratch index is trusted
diagnostic storage, not a defence against privileged filesystem mutation.

Bundle manifest binds four stream roots and actual start/midpoint/end
checkpoint hashes. Checkpoint files are bounded separately; pair snapshots
must still fit the active-state/checkpoint budget. Bundle metadata read
does not imply full chunk validation; open each stream and independently
check references/replay. Restore existing detached pair and exact event
suffix; replay the transaction generator one actual transaction at a time
to reconstruct inventory and verify midpoint prefix/suffix. No World
restore. Failed checkpoint remains forensic.

## Tests and measurements

Node >=22.12, npm ci, node --check scripts/bounded-streaming-physical-history.mjs,
node --check tests/bounded-streaming-physical-history.test.mjs, npm test,
npm run typecheck, npm run build. Tests log GAIA_STREAM_EVIDENCE and
GAIA_STREAM_MEASUREMENT. First two paired evidence fixtures use the
predecessor's materialized independently audited captures; full
cross-stream reference verification is likewise materialized. This
tests lossless disk transport and streaming replay, NOT bounded capture
or bounded cross-stream verification for all physical evidence.

Long mixed 600-tick event-only fixture streams actual append results with
production ledger capacity 16 (fixture configuration, not a change to
production defaults). Incremental structural record digest verifies scan;
same-config independent materialized capture compares final World state
and actual query, and compares predecessor archive JSON byte length and
build/open times. Disk bytes are logical file lengths (not allocated
blocks), exclude transient scratch index (reported separately). Timings
are one run, include file I/O and validation, not controlled hardware
benchmarks. Heap sample taken at tick/decoded-record boundaries; excludes
unobserved transient peak, OS cache and non-heap memory, includes World
and test runner. This is not a controlled monolithic heap comparison.
No new measured results are claimed until actual CI logs are inspected.

## Production integration design — not approved

Separate active authoritative World/inventory/physiology from hot
committed publication buffer and cold immutable evidence. A future
single publication coordinator must attach stable World/authority ID,
schema/reference/energy convention, global commit order, paired
revision/cursor and exact operation/receipt/heat/owner evidence. Use
backpressure before a physical action rather than drop evidence; define
how failure of archival I/O after physical commit preserves the committed
prefix and stops subsequent advancement. A hot buffer is not a second
physical inventory. Quiescent checkpoint root must bind all stream
positions and phase, retained ledger, authoritative pair and scheduler
cursor; commit with the same durable ordering as physical action.

File fsync alone does not make directory link creation durable across
power loss. Missing directory fsync, trusted root storage/rollback
protection, atomic cross-stream/tick physical commit, crash recovery,
retry/idempotence, multi-writer exclusion, disk quotas, orphan GC and
actual process-kill/power-loss tests remain unresolved. Never claim
production crash safety. No automatic adoption of orphan objects or
restart from failed checkpoint. Require independent audit of complete
cross-stream continuity using bounded on-disk lookups before adoption.

World Systems coordination request: define committed publication hooks,
global ordering, exact solvent-provisioning interval/cursor/receipt,
actual body/digestive/absorbed sample ownership, and failure phase
semantics; do not infer movement from events alone. Composite chemistry
needs explicit inventory schema/reference mode, real component masses,
reactant/product identity and allocation, atomic energy debit and actual
heat endpoints; no aliasing legacy pure samples or generic unsupported
replay. QA coordination request: independently verify bounded capture
and index integrity, missing/reordered/partial chunks, trusted root
rollback, crash injection at each commit boundary and actual adjacent
conservation under solvent/composite authorities once supported.

Production World retention and existing audit implementation unchanged.
