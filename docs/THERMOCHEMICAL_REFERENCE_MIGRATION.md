# Thermochemical reference migration contract — Sprint 011

Independent Physics proposal. No changes to chemistry species, transaction
executors, inventory, biology, World, or existing supported planners.
No actual migration, account credit, offset, or metabolic energy. New
src/sim/physics/reference-contract.ts provides versioned immutable manifests,
explicit compatibility guards, stamped diagnostic planners and read-only
historical boundary inspection.

## Baseline and existing authority

Verified main 582498fec9eb7c62ac1dbc86850112b08de57358; GitHub Actions
46795698389, 573/573 tests and TypeScript/build passed. PR #55 was still open
and unmerged at inspection, despite expected 580. No unfinished branch
imported. Recheck combined main after #55 integration.

The production species registry has nine phase-specific identities, rounded
atomic masses and standard formation enthalpies. createReaction checks
element/mass conservation and integer formation sums; planReaction revalidates
the equation and derives signed reference changes. planEnergyBudget uses those
values plus 25 C sensible increments; thermal.sensibleEnergyJ is an
absolute-zero offset for fixed-phase accounting and must not be added to
formation terms across identity changes. Existing physical graphite and
coupled graphite-to-water transactions settle actual mass and finite heat
destinations atomically. The v1 InventorySnapshot optionally contains
referenceChemistry (owner registration, pressure, finite capacity and receivedJ);
receivedJ is a historical receive-only reference heat sink, NOT spendable
energy. Neither account nor snapshot specifies a dataset ID. The receipt
includes the plan and next account; the coupled receipt also has a budget.
A version-1 ordinary snapshot without that account is matter-only, not a
formation ledger. Revision alone cannot identify a reference.

The isolated v2 snapshot has kind isolated-sucrose-dissolution, dedicated
owners, actual pure samples and composite solution records tagged
energyConvention local-direct-dissolution-reference. It includes actual
cooled heat-source samples, not a global reference account. Even before a
solution is created the entire mode is isolated. No generic legacy operations
or restore adapter. This boundary must be preserved; the recorded 6140 J/mol
local heat payment is not an unsettled deficit under a new reference.

## Immutable manifest and stamp

Three distinct schemaVersion:1 reference IDs, all nominal 298.15 K/100 kPa
and sensible reference 298.15 K:
- gaia-formation-reference-v1: fixed literal nine-species legacy table,
  chemical standard enthalpy, pure solid/liquid, ideal gas, ideal dilute
  aqueous legacy unit molarity convention. Formal dissolution +2060 J/mol,
  explicitly not validated physical heat. Existing reference planner retains
  its original restrictions. Provenance: CIAAW, NIST WebBook/JANAF,
  IUPAC/IUBMB 1994 Table I, CODATA water, Tewari & Goldberg 1984,
  Goldberg et al. 1989. See CHEMISTRY.md.
- gaia-local-direct-dissolution-v1: isolated local +6140 J/mol approximation
  (Ramos et al. 2005 doi:10.1016/j.ijpharm.2005.04.027; Gao & Rytting
  1997). No formation table, no validated finite excess model. Pure planner
  20–30 C, solute/water <=0.001; actual isolated physical experiment
  reference endpoints, separate actual warm water. No global coupling.
- calorimetric-reference-candidate-v1: five-species candidate, unit molality
  ideal dilute standard (limiting partial molar enthalpies), pure solvent
  and crystalline standard phase. No gas values claimed in candidate.
  Glucose -1262190, fructose -1259410, water -285830, aqueous sucrose
  -2220840, crystalline sucrose -2226690 J/mol. Not production approved.
  Separate IUPAC binary excess model at 25 C, 0<m<=2 mol/kg, pure
  feeds 20–30 C, final exactly 25 C. Mixed-sugar finite heat unsupported.

Manifests contain source/validity labels, immutable literal formation values,
and phase/rounded molar-mass identities for the supported species.
Never define an old version from whatever mutable/current registry happens
to exist. Legacy and candidate wrappers check runtime formation values and
species identities before delegation; local wrapper checks identities,
model and reference constants. Candidate wrappers also independently compare
delegated reference/excess terms against the pinned manifest, and verify
the chain retains unsupported mixed heat/volume/Cp fields as null.
Changing any reference, coefficient, property domain or
formation table requires reviewed new version and tests, not relabeling.
The existing upstream planners remain unchanged. A stamp is
{schemaVersion:1, referenceId:<known ID>}; assertReferenceCombination
requires all nonempty supplied stamps identical and checks operation
support. Equal temperature/pressure or numerically coincident reaction
enthalpies do not imply compatibility. Missing, malformed, unknown, mixed
or extra fields reject. Finite hydrolysis and production migration always
reject. Formal Hess accepts only the legacy or candidate network;
legacy-budget, local-dissolution-budget, candidate-binary-budget and
candidate-reference-chain each accept only their own ID. Wrappers return
detached frozen reference metadata plus the existing conditional budget.
No input accepts a caller-authored correction term. Compatibility is not
authorization, thermodynamic feasibility, actual settlement or proof that
all real inputs have been provided; controller must bind every participant.

## Historical snapshot provenance

inspectHistoricalReferenceBoundary(snapshot,{boundaryId,producerCommit})
recognizes only the pinned reviewed producer SHA above. The caller must
supply the actual historical provenance and stable inventory lifecycle ID
from a trusted checkpoint/manifest, not assume the current running version.
There is no cryptographic authentication and no evidence recovery for
unprovenanced saves. Unknown producer rejects. Review additional producer
manifests explicitly. The helper creates an ephemeral detached restore
validation copy using existing validators, not a live authority, and returns
only frozen metadata with schema, revision, cursor, mode, reference stamp
(or null for matter-only), historic receivedJ/capacity/id (not spendable)
or local composite IDs. No snapshot rewriting, no new accounts, no sample
retagging. Strict v1 allowed fields prevent existing restore's permissive
shape from stripping injected tags; v2 uses existing exact-field validator.
O(N log N) restore/canonical snapshot validation; intended for checkpoints,
not per-tick operation. Structural validation is not authentication or a
journal audit. A matching boundaryId/revision must be tied to actual
authority and content at the future executor.

assessReferenceMigration(snapshot,origin,targetCandidateStamp) returns
blocked with original metadata and explicit blockers, never new account,
sample, snapshot or transferred energy. No migration even when receivedJ
is zero, and no default candidate assignment for matter-only. Historical
local experiment tag stays local even with no products. Old save formats
and all existing transaction paths untouched.

Proposed future save envelope (not implemented as a save writer):
schema/version, stable inventory lifecycle ID, inventory revision, reference
dataset ID, solver/property-model IDs, producer commit, original payload
and authenticated manifest or trusted journal linkage. Each solution
record, plan and receipt carries reference ID and composition model;
each energy account carries its reference ID, lifecycle ID and capacity/
balance/revision, with explicit receive-only or validated physical store
semantics. Snapshot envelope and nested tags must agree before restore,
and unknown tags fail closed. Preserve original v1/v2 payloads as historical
archives. New authoritative snapshots cannot be loaded by older readers
that discard tags. Record exact actual adjacent boundaries at migration.

## Reproducible reference results and sensitivity

referenceHessCycle derives from the pinned formation numbers, not authored
net heat. Candidate +5850/-14930/-9080 J/mol; legacy +2060/-14930/-12870.
At fixed extent 1 mol candidate solid formation differs by -3790 J/mol;
dissolution demand difference +3790, local direct vs legacy +4080,
local direct vs candidate +290. These are diagnostic differences, not
energy to add or subtract from an account. At 1 kg crystal the candidate
vs legacy dissolution difference is 3790/0.342297 ~=11072 J/kg; a mere
arbitrary gauge shift of sucrose-solid alone changes reaction heats.
Element-reference shifts common to balanced reactions cancel; this
species-specific data change does not. Candidate predicts -5639.56
kJ/mol crystalline combustion versus legacy -5643.35, between NIST
reanalyzed -5643.4 +/-1.8 and -5637.4 +/-1.7 measurements. No claim
that candidate is uniquely correct. If +6140 is adopted as dilute anchor
with other terms fixed, implied solid -2226980 and net -8790 J/mol;
this sensitivity is not a selectable reference network.

2004 Terekhova et al. (doi:10.1016/j.tca.2003.09.005), Table 1, about
0.0025 mol/kg at 298.15 K, +5.85 +/-0.03 kJ/mol; adopted proxy.
1982 value +5.76, 2005 Ramos +6.14 +/-0.08 kJ/mol, different experiments
and uncertainty types. 380 J/mol observed spread, not confidence
interval; no independent uncertainty propagation. Binary finite
concentration excess at 0.0025 mol/kg ~1.408 J/mol, so cannot explain
registry disagreement. The source data and uncertainty limitations in
CONSISTENT_SOLUTION_THERMOCHEMISTRY.md remain applicable. Direct PDF
retrieval of the 1974 IUPAC and 2004 Terekhova copies was unavailable in
this review; indexed table/abstract and previously documented derivations
were used, no new constants inferred from inaccessible full text.

Versioned candidate binary budget calls the existing bounded planner:
H_ref=n*5850, H_excess=n*(563.2*m-29.50*m^2), Hs from pure feed
catalog properties relative to 25 C, final Hs=0 only at 25 C.
IUPAC 1974 PAC 40 391–454, VI/5; 1999 Reference materials for calorimetry
and differential thermal analysis, Thermochimica Acta 331 93–204 Table
49 corroborates the same coefficients/2.2 mol/kg literature bound.
Use stricter 2.0. 1 mol + 1 kg water: +5850 +533.7 =6383.7 J;
mass 1342297000000 ng. Crystal at 20 C, water 24 C instead:
Hs_in=.342297*1240*(-5)+4182*(-1)=-6304.2414 J;
conditional heat 12687.9414 J. Not a physical authorization.
1 mmol reference chain with 1 kg water gives 180156000 ng each
glucose/fructose and 999981985000 ng water, 1000342297000 ng total;
exact +5850000/-14930000/-9080000 microJ; mixed heat null.
Independent test reconstructs mass and formation terms literally.

Numerics: referenceSensitivity uses safe integer micromoles, BigInt
products and signed safe integer microJ. Max extent from largest
absolute result 12870 J/mol is floor(MAX_SAFE_INTEGER/12870) micromol;
one more rejects. Binary energy uses normal finite double precision
and existing rejection of swallowed terms; no precision claim beyond
model arithmetic. 64 eps tolerances in existing physical settlement
are much tighter than experimental uncertainty; no tolerance permits
reference mismatches. Difference in formation values is 3790 J/mol,
many orders beyond double precision. Temperature/pressure alone cannot
fix it. No separate correction account or biological credit.

## New mixed-sugar evidence review

- Goldberg, Tewari & Ahluwalia (1989), PMID 2722882, direct enzyme
  hydrolysis at buffered conditions and standard extrapolation; -14.93
  +/-0.16 kJ/mol, delta Cp +57 +/-14 J/(mol K). Reaction delta Cp
  is not whole solution heat capacity. Retain reference-only chain.
- Snyder & Hattenburg, NBS Monograph 64 (1963),
  https://doi.org/10.6028/NBS.MONO.64, pp.2,5/table 3: direct
  densities of equal masses of D-glucose and D-fructose in distilled
  water at 15/20/25/30 C, observed concentrations about 4.91–82.74
  mass percent. This is positive evidence for a future fully inverted
  mixture density model, not residual sucrose or enthalpy. At 25 C
  table 3 observed 1.01619 g/mL at 4.9086 mass percent; the dilute
  reference-chain guard <=0.01 mol/kg corresponds to <=~0.18 mass
  percent hexoses, below these direct observations. No extrapolation.
- Sanchez-Romero et al. (2021), doi:10.1111/1750-3841.15693:
  measured Cp curves for fruit-juice model mixtures with glucose,
  fructose, sucrose, acid, pectin and water. Abstract reports component
  interactions and empirical prediction; full composition-specific
  coefficient validation not available here. Cp alone cannot determine
  reference-temperature mixed excess enthalpy.
- Catte et al. (1994), doi:10.1016/0378-3812(94)80086-3:
  binary excess enthalpy and ternary water-sucrose-glucose water
  activity/osmotic predictions. Peres & Macedo (1996),
  doi:10.1016/S0378-3812(96)90013-8, modified UNIQUAC binary-fitted
  temperature-dependent parameters and multicomponent phase-equilibrium
  predictions, symmetric fused-sugar reference. Need reference conversion,
  verified cross interactions and calorimetric validation before using
  temperature derivatives for excess enthalpy. Phase equilibrium fit
  is not direct heat validation.

A narrower physical hydrolysis heat domain is NOT justified by these data.
Even at isothermal 25 C, missing product glucose-fructose excess enthalpy
prevents finite chain heat closure. Density evidence alone is not enough.
Reference endpoints remain supported only in existing <=0.01 mol/kg
fixture domain; all actual finite hydrolysis, partial inversion with
residual sucrose, nonreference T, arbitrary solution additions and
adiabatic predictions remain unsupported. Need finite mixed composition
enthalpy relative to compatible standard states, plus Cp/volume/
solubility validation for actual thermal and capacity operations.
No invented ideal mixing or additive Cp.

## Recommended coordinated migration sequence

1. Architecture and Chemistry approve a jointly evaluated versioned data
   network, including uncertainties/covariance where available; choose
   anchor and explicitly retire or retain local 6140 experiment as separate
   history. Do not overwrite legacy constants or existing receipts.
2. Introduce authoritative dataset/property tags at bootstrap, snapshot
   and receipt boundaries; version schema and readers. Verify actual
   historical producer manifests and retain raw archive, account balance,
   stable sample IDs, revisions and journals. Reject ambiguous histories.
3. Keep old account and local experiment history closed under original
   interpretation; no automatic cross-reference merge or spendable
   balance. For future candidate domain, create explicitly authorized
   new state with independently validated matter and energy boundary.
   If continuity is needed, derive an actual physical transition and
   settle it with finite sources/destinations, not numerical offsets.
4. Add solution-aware energy planner with shared composition and reference
   ID, separate formation/excess/sensible terms, exact solvent/solute
   partition, compatible Cp/phase/volume domain and finite authorized
   destinations. Validate all participant tags before staging; no
   mixed hydrolysis until data gate met. Review food metadata and
   derived reactions/audits, do not add nutritional reference stores.
5. Chemistry owns executor migration; QA reconstructs actual adjacent
   mass/enthalpy/account boundaries and replay, Biology coordinates
   protected owners/transport/grid/capacity. Run old and new version
   tests, stale/forged/incompatible rollback, save migration and replay
   before enablement. No World integration or physiology here.

Tests: literal reference arithmetic, binary/sensible reconstruction,
integer precision, compatibility matrix, real legacy graphite commit,
real isolated local dissolution and checkpoint classification, no
relabeling/account changes, forged tags and unknown producer rejection.
Run npm test, npm run typecheck, npm run build. Diagnostic logs
GAIA_REFERENCE_MIGRATION_SENSITIVITY, _BINARY, _CHAIN, _LEGACY_BOUNDARY,
_LOCAL_BOUNDARY.
