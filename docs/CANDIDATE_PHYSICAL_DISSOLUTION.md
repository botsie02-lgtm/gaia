# Isolated candidate-reference physical dissolution — Specialist Sprint 011

## Scope and convention

The existing Sprint 010 local direct experiment, its version-1 composite,
version-2 snapshot, local +6140 J/mol convention and executor are unchanged.
This separate opt-in experiment uses ONLY the merged Physics
planBinaryDissolutionReferenceBudget from solution-thermochemistry.ts.
See CONSISTENT_SOLUTION_THERMOCHEMISTRY.md for the provisional reference
network, source provenance, scientific uncertainty and binary correlation.

The candidate ID is calorimetric-reference-candidate-v1: 298.15 K,
100 kPa, ideal-dilute neutral solute/pure solvent standard states, with
a measured dilute dissolution proxy +5850 J/mol (Terekhova et al. 2004,
DOI 10.1016/j.tca.2003.09.005) and relative apparent molal enthalpy
from IUPAC 1974 VI/5, pp.435–436. For n moles sucrose, m mol/kg water,
the already merged planner computes n*5850 plus n*(563.2*m-29.50*m^2)
J, for 0 < m <= 2.0. No new calculation of formation properties or
alternate energy planner is introduced by Chemistry. The production
registry's implied +2060 J/mol and local direct +6140 J/mol are NOT
interchangeable with the candidate reference, and the discrepancies
are not heat credits or correction accounts. The Physics flags
productionCompatible:false and executable:false remain unchanged.
The returned planner result is conditional, never an inventory action.
The new executor settles a specifically isolated physical experiment
from actual inventory holdings; it does not grant production eligibility.

## Representation and lifecycle

PhysicalInventory.initializeCandidateSolutionExperiment(pureSamples,config)
constructs a separately quarantined instance with four distinct
solution-candidate:<token> owners (crystal, solvent, warm-water source,
product), explicit referenceId and positive finite productCapacityNg.
All pure samples must match their registered material/phase/owner and
canonical integer-ng mass. Crystal and solvent exactly 25 C, source
25–30 C. No product stock allocated at bootstrap, no implicit heat.
The caller is a trusted controller that certifies actual source access,
purity, pressure and physical apparatus; namespaces are not authentication.

A candidate composite has version:2, kind:binary-sucrose-water,
model:binary-sucrose-water-v1, energyConvention:calorimetric-reference-candidate-v1,
sampleId, ownerId, solventWaterNg, dissolvedSucroseNg,
temperatureMilliC:25000 and pressurePa:100000. This is not a pure material
or a second holding of its constituent parts. No massKg, totalMassNg,
stored energy or independent solute/solvent records. The candidate
reference and finite excess enthalpy state are derived from components
by the merged budget. describeCandidateSolution also calls the merged
binary physical property planner to derive total mass, Cp, capacity,
density and volume; its property correlations retain their documented
approximate domain. The returned properties.diluteEnergySupported flag
refers to the OLD local-direct model only; it is not the candidate's
energy domain. At 25 C the solution sensible increment is zero, NOT
its Cp. No off-reference solution thermodynamics or mixing.

One inventory object has one ID cursor, revision and owner membership
index. Pure and composite records are disjoint; the new candidate map
holds only actual candidate composite records, not duplicate stocks.
Local and candidate modes cannot coexist in one instance. Candidate
getCandidateSample and forCandidateOwner are immutable actual views.
candidateSolutionSnapshot returns version 3, kind
isolated-candidate-sucrose-dissolution, config (including referenceId),
revision, nextSampleId and one ordered list of pure/composite records.
restoreCandidateSolutionExperiment validates exact fields, reference ID,
version, ownership, supported masses/properties/concentration, unique
IDs across pure and composite, cursor, and aggregate product capacity.
Because only positive formation can commit, live solution count equals
revision. Restoring trusted serialized state is not proof of historical
authenticity or permission to re-bootstrap the same physical stock in
multiple inventories. Persist the entire snapshot together; no
conversion between versions 1, 2 and 3 or exchange between references
is supported. All legacy views and operations (including graphite,
coupled oxidation, transfer, split, combine, contact and audit captures)
reject candidate mode even before any solution exists. Local methods
and restore reject candidate mode/records; candidate methods and restore
reject local. Neither a caller-supplied reference tag nor a raw planner
result can convert existing physical stock. There is no transfer of
source heat or composite samples between experimental inventories.
The raw composite cannot enter generic material thermal/energy APIs.
No existing auditor scope is broadened.

## Privileged request and settlement

```ts
const config = {
  referenceId: 'calorimetric-reference-candidate-v1' as const,
  crystalOwnerId: 'solution-candidate:crystal',
  solventOwnerId: 'solution-candidate:solvent',
  heatOwnerId: 'solution-candidate:heat',
  productOwnerId: 'solution-candidate:product',
  productCapacityNg: 4_000_000_000_000,
  pressurePa: 100000 as const,
};
const inv = PhysicalInventory.initializeCandidateSolutionExperiment([
  {ownerId:config.crystalOwnerId,materialId:'sucrose',phase:'solid',
    massKg:.684594,temperatureC:25},
  {ownerId:config.solventOwnerId,materialId:'water',phase:'liquid',
    massKg:1,temperatureC:25},
  {ownerId:config.heatOwnerId,materialId:'water',phase:'liquid',
    massKg:1,temperatureC:30},
],config);
const receipt=inv.dissolveSucroseCandidate({
  kind:'dissolve-sucrose-candidate',referenceId:config.referenceId,
  expectedRevision:inv.revision,crystalSampleId:1,solventSampleId:2,heatSampleId:3,
  crystalOwnerId:config.crystalOwnerId,solventOwnerId:config.solventOwnerId,
  heatOwnerId:config.heatOwnerId,productOwnerId:config.productOwnerId,
  requestedDissolvedNg:342_297_000_000,
});
```

Select one exact positive crystal aliquot (not clipped to stock or
saturation), one whole actual solvent sample and one distinct actual
warm-water source. All pure and component masses and product capacity
are bounded by the merged fine transport limit 2^50 ng; use
transportKgToNg, validateTransportNg and transportSplitKg to verify
canonical masses and actual representable partial crystal subtraction.
No normalization, tolerance top-up or biological consumption grid
rounding. The entire selected solvent moves into the composite and
its old pure ID retires. The original crystal ID remains with a
positive representable remainder or retires at exhaustion. New
solution receives the next sample ID, and capacity counts both actual
components of all existing and proposed composites. In contrast to
local clipping, insufficient selected crystal or out-of-domain
candidate concentration rejects; no automatic alternative selection.
All pure feeds and final solution are exactly 25 C; the merged planner
supports wider initial temperatures but this physical executor does not.
The budget is positive (endothermic) in this domain. Only a real
disjoint warm water sample supplies it: candidate source endpoint is
T_after = T_before - requiredHeat/(mass*catalogCp). Require enough
sensible heat above 25 C, representable positive cooling, final T
>=25 C, and actual representable sensible loss matches demand within
64 machine epsilons of movement scale. No account flow, heat setter,
arbitrary energy input, or use of local convention.

Construct actual immutable remainder/source/product records before
publication. Verify exact component mass (and hence C/H/O conservation)
from actual decoded before/after records, unchanged heat source identity,
mass, phase and owner, and actual sensible loss from its temperature
difference. Replan from staged composite components using the merged
candidate budget; independently reconstruct actual feed and product
sensible terms from physical records, compare dilute and excess terms
with initial budget, and compare resulting demand with actual source
loss at movement scale. No duplicated finite-excess implementation in
production. The tests independently calculate the published polynomial
and reference terms from actual snapshots. No legacy absolute-zero
energy offset. All validations and receipt construction precede the
revision recheck and synchronous publication of the affected pure
records, composite, index, allocation cursor and revision. Failure
leaves everything untouched, including object identity of existing
records. No crash-safe persistence or adversarial-code isolation claim.

The immutable receipt retains the candidate planner result and
properties, actual before/after source/crystal/solvent identities,
solution, created/retired IDs, actual dilute, excess and sensible
terms, actual heat loss and demand, residual and component residual.
It is evidence of the committed experiment, not re-applicable credit.

## Demonstrations and testing

Dilute: select 1 g from 2 g crystal, 1 kg solvent, 10 g warm water at
30 C. Expected reference +17.090421476 J, finite excess +.004806069 J,
total +17.095227545 J, heat source about 29.5912188535 C. Retain 1 g
crystal and 1.001 kg composite; a second untouched solvent sample
allows a repeated physical experiment after restore.

Higher: select 0.342297 kg crystal from 0.684594 kg, 1 kg solvent,
1 kg warm water at 30 C. At 1 mol/kg water, +5850 J reference,
+533.7 J excess, +6383.7 J total, source about 28.4735294118 C.
Retain 0.342297 kg crystal; composite 1.342297 kg.
At exactly 2 mol/kg, +11700 J reference, +2016.8 J excess,
+13716.8 J total, source about 26.7200382592 C in the 1 kg source
fixture; one ng above domain rejects. These are modeled endpoint
acceptance values, not measurements of real calorimetry.

Tests emit GAIA_CANDIDATE_DISSOLUTION_DILUTE and
GAIA_CANDIDATE_DISSOLUTION_HIGHER using actual adjacent snapshots,
independently reconstructed component/element and energy totals,
and receipt. They also verify exact upper bound, crystal shortage,
capacity, insufficient and unresolved heat, owner/identity and
reference mismatch, noncanonical remainders, allocator exhaustion,
stale revision, deterministic paired restoration, legacy quarantine,
local execution/regression and cross-reference rejection.
Run npm test, npm run typecheck and npm run build. Actual CI
results are reported in the PR; CI explicitly invokes all three.

## Integration limitations and proposed future interface

This is a conditional constant-pressure reference endpoint experiment.
No rate, apparatus conductance, solution thermal trajectory, volume/PV
work, real process entropy or uncertainty propagation is established.
The hotter separate reservoir can conditionally supply the endothermic
demand, but physical contact and separation are controller declarations.
Strict relative energy resolution can reject otherwise valid small
movements from a large reservoir; no correction term or rounding.
The candidate reference is provisional, not production migration.
Do not feed these records to the global formation ledger or interpret
local direct heat as candidate heat. The candidate ID must travel with
future authoritative physical enthalpy state, including finite excess
and sensible terms; a solution-aware planner must explicitly reject
incompatible IDs and unsupported temperature/composition ranges.
An explicit migration/settlement contract, coordinated with Physics and
QA, must reconcile reference data, preserve historical accounting and
prove actual before/after conservation before enabling any exchange.
No independent migration of the production registry here. Mixed-sugar
hydrolysis, absorption, cross interactions, mixed Cp/density and
physiology remain unsupported; the binary model cannot be applied to
mixed glucose/fructose. No biological integration, precipitation,
general mixing, arbitrary heat credit, ATP or metabolic energy.
