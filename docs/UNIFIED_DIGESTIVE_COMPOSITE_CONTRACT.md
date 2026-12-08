# Unified digestive composite contract — Chemistry Sprint 014

## Authority and baseline

Architecture V3 assignment. Verified main 0f39bbcb86194bc7749653ba2a1fc169c2fef70a,
CI 47969075273 job 147150237708: 717/717, zero failures/skips/cancellations,
syntax, standalone typecheck and Vite build passed. No unfinished dependency.
Read with PHYSICAL_INVENTORY, BIOLOGICAL_COMPOSITE_MATTER_FOUNDATIONS,
COMPOSITIONAL_REACTION_FOUNDATIONS, CANDIDATE_PHYSICAL_DISSOLUTION,
DIGESTIVE_DISSOLUTION_THERMAL_FOUNDATIONS and DIGESTIVE_COMPARTMENT_PROGRESSION.

New isolated module unified-digestive-composite.ts; no existing production
file changed, no actual stock bootstrap or second PhysicalInventory.
A hypothetical scope is input/output evidence, not a registry or reservation.
No World or actual digestive transaction, no hydrolysis, no mixing with an
existing solution, no absorption, no physiology or energy benefit. Previous
proposal and quarantined binary experiments remain unchanged.

## One identity and one composition

UnifiedComposite schemaVersion 1 has kind prospective-unified-digestive-composite,
sampleId, ownerId, propertyModel binary-sucrose-water-v1, composition (the
existing AqueousComposition v1, not a parallel mass descriptor), and lineage
(crystalId, solventId, donorId, formedAtRevision). The reference stamp,
temperature and pressure occur ONLY in the nested descriptor. Species keys
water-liquid, sucrose-aqueous, glucose-aqueous, fructose-aqueous are exact;
the last two must be zero in this physical formation contract. Positive
water and sucrose, whole legacy-grid crystal mass, bounded canonical integer
ng, supported reference and phase, 25000 mC / 100000 Pa, validated binary
concentration and properties. The existing composition planner may represent
mixed matter-only proposals but cannot imply a physical mixed solution.
No duplicate total, pure component sample, stored energy, or invented
mixed Cp/density/enthalpy. Derived describeComposition remains matter-only;
binary property/heat checks are obtained only through merged Physics.

This replaces two prospective descriptions conceptually, not by an automatic
migration. Sprint 013 flat solventWaterNg/dissolvedSucroseNg and referenceId
map to nested component keys/stamp; its heatId maps to donorId. Candidate
experimental records project via existing projectCandidateComposition but
lack biological owner authorization and lineage. No copying/retagging actual
candidate or legacy stock. No public conversion routine.

Owner proposal: choose Biology's existing hypothetical compartmentOwnerId
(agentId,'digestive-lumen'), metabolism-digestive-lumen:<id>, over Sprint
013 Chemistry's proposed metabolism-digestive-solution:<id>. This is a
naming decision for the unified contract only; no production owner registered.
Body/food/solvent/absorbed owners use existing Biology derivation. External
prospective-heat:<token> is distinct and fixture-only; body, absorbed,
solvent, potable or waste water cannot be used as a donor. Biology/Architecture
must review actual ownership, donor access and compartment registration.

## Scope, capacities and identity

UnifiedScope schemaVersion 2, unique prospective kind, lifecycleId, global
revision and nextSampleId, detached policy, one sorted list of existing
PersistentSample-shaped pure records or unified composite records. No
numeric version field, so legacy and isolated restores reject even a pure-only
scope. Complete single-individual hypothetical scope plus selected external
donor holdings; unrelated World owners not modeled. Scope validation checks
unique live IDs, allocator above all live IDs, exact fields, pure catalog
phase and mass validity, per-sample legacy food/body grid, owner and binary
composition. Reject historical role conflicts, live/reused retired solvent,
duplicate or nonmonotonic formation revision in product allocation order,
and invalid participant IDs. This is not historical authentication; only a
checkpoint plus ordered witnesses reconstructs the modeled path.

Policy explicitly binds owner roles and composite, pure-solvent, absorbed,
combined-digestive, crystalline and aggregate-water caps plus body/free
solvent reserves. Use merged Biology describeDigestiveAccounting on
derived disjoint records, not externally provided duplicate totals.
Retained molecular water = body + pure digestive + pure absorbed + bound
water; retained food matter = crystal + dissolved carbohydrates; combined
digestive = crystal + pure solvent + full composites. External donor water
excluded from physiological caps but included in physical conservation.
Caps validated before/after; reserve checked on candidate successor.
Only crystalline headroom increases; no new aggregate water, combined
headroom, nutrition, or hydration. Ingestion, drinking, provisioning,
turnover and fine transport must eventually all enforce this partition;
existing live authorities cannot handle composites.

## Transaction preconditions and staged changes

Request binds kind, lifecycle, expected revision AND allocator cursor,
individual ID, reference stamp, property model, crystal/solvent/donor
IDs and exact selected crystal ng. Reject stale identity, aliases, wrong
owner, unsupported species, overdraw, noncanonical or off-grid aliquot,
capacity, reserve and safe-integer revision/cursor exhaustion. Source
records stay unchanged until all preconditions checked. Selected crystal
is fully retired only on exhaustion; otherwise retains its original ID,
owner, phase and temperature with exact representable remainder. Selected
whole solvent retires. Distinct donor retains ID, owner, phase and mass;
only its hypothetical temperature changes. New product gets current
nextSampleId; next cursor and revision increment once. Unrelated records
remain unchanged. No independent component IDs, free mass or automatic
reselection. Formation always creates a distinct solution; it does not
combine with occupied lumen products, whose mass counts toward cap.

Reuse merged Physics planDigestiveThermalEndpoint with actual hypothetical
record-derived fields. This pins reference and catalog Cp, 25 C feeds and
product, 100 kPa, molality <=2 and saturation, full three-input mass <=2^50 ng,
positive finite donor heat above 25 C, donor initial 25–30 C in exact integer
millidegrees. **New conservative restriction:** cooled donor temperature
may not round-trip through integer millidegrees. Such a donor cannot be
reused in this contract; no rounding or fabricated heat adjustment. Repeated
positive fixtures use distinct fresh donors. Physics must approve a future
non-grid donor input contract and rate/contact geometry; do not widen the
model here. No assumed 37 C, off-reference endpoints or physical contact.
Calculate actual staged donor loss independently from endpoint records and
replan candidate demand from the product; reject residual beyond inherited
64-epsilon movement-scale tolerance. No reference discrepancy credit,
formation energy from legacy ledger, or finite hydrolysis heat.

Exact BigInt mass and C/H/O atom-mole numerators use rounded registry
molecular weights and a common product denominator M_water*M_sucrose*1e6.
Check solid and aqueous sucrose identity, compare before/after exact rational
ledgers including untouched body/absorbed and external donor water. Ledger
serialized as decimal strings. Independent fixture uses literal 18015 and
342297 mg/mol and chemical formula counts, not planner/registry totals.
No isotope-accurate claim. Composition descriptor retains its own existing
LCM-based ledger; both denote exact same modeled atoms.

## Historical witness and prospective replay

FormationWitness is not a committed receipt: schemaVersion 1, distinct
prospective kind, request and policy, proposed revision/cursor, sorted
touched before/after records, created/retired IDs, exact scoped ledger and
heat diagnostics, executable:false, committedRevision:null, authorizedHeatJ:null,
metabolicEnergyCreditedJ:0. verifyUnifiedWitness requires independently
supplied checkpoint, recomputes all preconditions and successor, and checks
all witness fields recursively; rejects altered mass, heat, lineage,
retirement, policy or replay. No applying user-supplied deltas. This is
deterministic hypothetical reconstruction, not persistence, authentication
or an actual journal. Replay only dissolution witnesses; no interleaved
World operations or checkpoint migration. Full historical reconstruction
requires genuine committed transaction journal, lifecycle identity and
ordered unrelated transaction records.

## Future production integration gates (not approved)

- Architecture: versioned tagged union in single PhysicalInventory, global
  identity and owner index, one allocator, revision and atomic publisher.
  No competing experimental authority. Define compatibility of legacy
  referenceChemistry, candidate and local conventions; avoid implicit
  changes to historical energy. Keep pure kg format for unrelated samples.
- Chemistry: bind actual inventory object/lifecycle, actual participants and
  exact expected revision/cursor under single authority; validate actual
  per-owner records, aggregate caps, supported references; stage all touched
  records and receipt before publishing; commit once, or leave records,
  membership, cursor, revision and journal unchanged. All generic operations
  must reject unsupported composite types, not silently skip them.
- Physics: approve source route, reference/property stamp, real finite
  thermal contact and representability policy; no unsupported mixing,
  off-reference energy, rate or entropy claims. This module calls the
  merged planner rather than inventing alternate coefficients.
- Biology: approve lumen owner naming, full capacity semantics, donor
  exclusivity, individual/profile, interval and scheduling/reservation;
  preserve aggregate retained water. Real stage after turnover/provisioning,
  before any separately authorized residual fine transport. Reobserve
  revision and holdings after successful commit. Rejection must not advance
  a cursor or apply physiological feedback. No stage cursor here.
- Performance/QA: extend union-aware snapshots, journal and checkpoint
  replay, historical owner index, independent conservation auditor,
  committed-prefix failure handling, archive and corruption tests.
  Prospective witness is design input, not actual production audit.

This is written coordination against merged Physics and Biology contracts,
not evidence that the specialists approved a migration or communicated
directly. Production changes require separate approval.

## Acceptance fixtures

Eight isolated deterministic tests: exact partial formation/ledger and
independent reference heat, repeated fresh-donor formation/exhaustion,
JSON witness replay, aliasing/stale lifecycle/revision/cursor/wrong owner,
composition/reference/duplicate IDs/lineage/restore isolation, all cap
and reserve checks, allocator/revision exhaustion, unsupported heat and
temperature, and witness tampering. Failure checks preserve input records;
no production transaction rollback claim. Positive fixture uses .0625 kg
crystal, .125 kg selected solvent, .125 kg separate 30 C donor, .125 kg
free reserve, .25 kg body water, .0625 kg absorbed water and a second
.125 kg donor. Selected crystal .03125 kg; product .15625 kg; expected
heat 570.1922085278011 J, projected donor 28.90924493825385 C.
Trace GAIA_UNIFIED_COMPOSITE_ENDPOINT is hypothetical evidence only.
Expected combined test count 725. Local GitHub DNS blocked checkout;
CI must verify npm test, typecheck and build before acceptance.
