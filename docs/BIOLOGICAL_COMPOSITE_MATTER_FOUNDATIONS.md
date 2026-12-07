# Biological composite matter foundations — Chemistry Sprint 013

## Status and authority

Starting main 948d446fda8cb271f51b28f18931a7dc77c195ea. PR #71
(bc945788016928e488997fca23b2bba9e6630fc1) and #77
(cd415f4c7838001fedad3d76c1d2f17df0c3f42f) merged. Sprint 012 CI
46812668267 job 143226539924 successful, standalone typecheck/build successful.
Post-merge main CI 47743831253 job 146380973433 verified 679/679 tests,
zero failures/skips/cancellations, standalone TypeScript and build passed.
No unfinished branch dependency.

This is a prospective scoped, immutable contract, not an inventory, an adapter
to World, an authorization check or a commit API. The only new module is
src/sim/chemistry/biological-composite-proposal.ts. No production call sites.
No physical hydrolysis, migration, mixed heat, absorption, or physiology change.
All candidate/local binary experiments and legacy inventory remain unchanged.
The model has no process rate, kinetic or anatomical claim.

## Investigation and coexistence

PhysicalInventory currently uses pure PersistentSample records and derived
owner membership. Local v2 and candidate v3 snapshots add quarantined composite
maps under dedicated namespaces; they reject legacy methods even before any
composites exist. Candidate v3 also assumes live composite count equals
revision, which cannot hold with unrelated World transactions. Do not rename
owners, create a shadow experiment with copied living matter, or convert local
heat settlements into candidate heat. Legacy v1 pure records can have arbitrary
catalog-supported floating kg masses and optional referenceChemistry; therefore
do not quantize or relabel every legacy record to introduce composites.

Future reviewed production design: one registry and shared monotonic allocator,
revision and owner membership; a discriminated union of existing pure records
and independently versioned composites. A composite has one sampleId/ownerId;
its components have no independent sample IDs or transferable records.
Owner queries must be union aware; pure-only consumers reject composite types
instead of skipping or treating them as pure material. Generic transfer,
split/combine, thermal contact, chemical oxidation, reference accounts, audit
and history paths require explicit compatibility review. A new schema/version
would be necessary; this proposal does not reserve a production version number.

## Executable validation of a nonexecutable proposal

CompositeHoldingV1: version 1, kind prospective-digestive-binary-holding,
one sampleId, ownerId, referenceId calorimetric-reference-candidate-v1,
25000 mC, 100000 Pa, solventWaterNg, dissolvedSucroseNg and lineage
(crystalId, solventId, heatId, formedAtRevision). Kind implies liquid binary
solution, not pure water. No independent totalMassNg, massKg, stored heat,
formation correction, glucose or fructose. Both components positive and total
bounded by transport limit 2^50 ng. Component totals and capacities derive from
records; exact BigInt aggregation. Future composition version must be separately
reviewed and cannot merely accept extra species fields.

CompositeSnapshotProposal uses its own schemaVersion:1 (no version field)
and distinct kind
prospective-digestive-inventory-scope, lifecycleId, revision, nextSampleId,
explicit finite policy and sorted pure/composite sample list. It is a complete
hypothetical scope for ONE individual plus external heat fixture; other World
owners and legacy reference accounts are deliberately not modeled. It is not
a snapshot of a live inventory or a migration/restore adapter. No bootstrap
from actual inventory, mutable class, transaction publisher or authority token.
Lifecycle ID is a structural label, not authenticated identity. Request and
scope must agree on lifecycle/revision. Only trusted fixtures may be supplied.

Policy binds digestive-food:<id> (pure solid sucrose at 25 C), metabolism-
digestive-solvent:<id> (pure liquid water at 25 C), proposed metabolism-
digestive-solution:<id> (binary composites), and distinct
prospective-heat:<token> (pure liquid water at 25–30 C). The heat namespace is
fixture-only, not a real biological authority. Actual heat contact, pressure,
purity, source access and ownership must be certified in later integration.
No body/absorbed/waste water used as heat supply. Scope is deliberately
narrower than production inventory, not a design for all material types.
Whole selected solvent is consumed as pure holding; partial crystal selection
must be a positive whole 976562500 ng legacy quantum, with exact representable
subtraction and remainder; zero remainder retires crystal. No rounding or
clipping. Arbitrary canonical ng solvent is accepted; neither consumed solvent
nor dissolved sucrose is represented as separate pure records afterward.

Balances distinguish free solvent, bound solvent, retained crystalline sucrose,
dissolved sucrose and separate heat-source water. Composite capacity includes
all occupied plus proposed product component mass; combined digestive capacity
includes retained crystals, free solvent and composites once each. Formation
preserves combined mass, separately verifies water and sucrose totals and
leaves heat source matter unchanged. Minimum free solvent applies after
formation. No absorption or usable nutrition relief.

## Prospective stages

1. Validate immutable snapshot shape, exact fields, scope, owners, positive
   canonical mass, phase, reference, supported binary endpoint and capacity.
   Rebuild ordered records and reject duplicate IDs/cursor regressions.
2. Check expected lifecycle/revision and three distinct selected pure IDs,
   exact owner roles and positive available whole-grid crystal aliquot.
3. Derive actual selected components and partition; allocate only hypothetical
   next ID; solvent retires, crystal retains ID if remainder exists, heat
   retains ID and all non-temperature fields.
4. Call merged planBinaryDissolutionReferenceBudget and describeSucroseSolution
   for reference and property validity. Require candidate flags false,
   reference endpoints and supported finite binary properties. For 0<m<=2
   mol/kg, heat is n*5850 + n*(563.2*m-29.50*m^2) J; this is existing candidate
   data, not a new production formula. Source must have finite catalog
   mass*Cp and sufficient sensible heat above 25 C. Prospective temperature
   must strictly decrease, remain >=25 C, and actual representable loss
   must match demand within 64 epsilons at movement scale. No extra heat
   account, energy offset, credit or correction. No use of mixed Cp/density.
5. Construct all hypothetical successor records, revalidate capacity and
   free solvent reserve, independently recompute exact component totals from
   before/after records, replan product heat. Return immutable endpoints,
   proposed created/retired IDs, heat diagnostics, executable:false and
   committedRevision:null. No side effects even on failure.
6. Future actual commit (NOT implemented): lock/recheck actual inventory and
   paired Biology/World authorization, revision, allocator, rate/cursor,
   owner caps, actual heat source and all exact record identities; publish
   touched union records/index/cursor/revision and correlated committed
   receipt atomically, then publish physiological/cursor outcomes. On any
   error leave actual state and committed history untouched. No provisional
   cursor advancement, synthetic relief, or retry with invented matter.

## Snapshots and history

Restore of prospective scope detaches and freezes inputs, validates exact
fields, positive IDs, allocator above all live IDs and each composite's
earlier distinct input IDs. Formation revisions positive, unique per scoped
live product, <= current revision. A retired solvent cannot also be live or
claimed twice. A live or historical ID cannot occupy inconsistent participant
roles. This is structural validation only, not history authentication.
Source history and retirement are not globally reconstructible from a current
snapshot. Persist actual future committed receipts with lifecycle, before and
after revision, created/retired identities, owner and all actual before/after
component/temperature records. History must preserve pure/composite tags and
reference ID, exact integer components, allocation cursor and ordered lineage;
retired IDs must never be allocated again, including across checkpoint restore.
A legacy snapshot with no composites may only be migrated after reviewed
compatibility and reference accounting. Legacy restore only checks numeric version, so the distinct schemaVersion
field is necessary even before any composite exists; tested rejection of
pure-only prospective snapshots. Do not accept this kind in legacy restore; no conversion between v1/v2/v3 existing formats. Performance/history
must audit archive schema, replay, committed-prefix and historical views.
Full cross-owner historical authenticity requires actual journal/paired World
state, not inferred from lineage alone.

## Biology/Physics approvals needed

Biology's current food accounting is whole-grid solid sucrose; its retained
water/provisioning/transport views recognize pure liquid water. Need explicit
union-aware food totals (solid plus dissolved), free digestive solvent (pure
only), bound solvent (composite only), aggregate retained water (count both
once), body-water floor separate, combined digestive cap and occupied product
cap. No dissolved nutrient is absorbed or physiological relief earned. Review
paired cursor timing, rate eligibility, stable individual binding, competing
actions and source exclusivity. Do not simply route bound solvent through
existing pure-water transport. Biology screen currently assumes empty proposed
destination and requires actual interval/provisioning completion; the proposal
has no rate or scheduling authority and cannot replace that screen.
Physics must approve biological finite endpoint applicability, thermal source
and actual contact geometry, consistent reference, property domain and
settlement including any off-reference temperatures. No energy from hydrolysis
or reference discrepancies. Architecture must approve production schema,
mixed-reference coexistence, owner policies, transaction and snapshot/history
migration before live integration; QA must independently audit actual snapshots,
membership, cursor, revision, heat and rollback. No claim approvals obtained.

## Acceptance evidence and limitations

Six deterministic tests, tests/biological-composite-proposal.test.mjs:
independent literal C/H/O rational oracle and mass from before/after records;
independent candidate polynomial and water Cp; repeat formation and restore,
capacity/occupied product, reserve, stale/foreign requests, alias/wrong owner,
unsupported concentration, insufficient heat, off-grid/overdraw, malformed
snapshots, retired IDs and unchanged legacy inventory. Positive fixture uses
0.25 kg retained crystal, 0.5 kg selected solvent plus 0.5 kg reserve, and 1 kg
external water at 30 C. Select 0.125 kg crystal (128 legacy quanta), retain
0.125 kg, create 0.625 kg composite with one ID and keep 1.25 kg total digestive
matter. Trace is prospective, not an actual committed physical observation.
Negative fixtures assert no input mutation; production atomic rollback and
World scheduling remain untested because there is no production executor.
Local checkout unavailable (DNS); actual npm test/typecheck/build status
must be obtained from GitHub Actions. No claim of successful CI until verified.
