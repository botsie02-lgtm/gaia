# Compositional reaction foundations — Specialist Sprint 012

## Scope

This is a matter-only, isolated proposal layer, not an inventory, physical
solution property model, transaction executor or biological authority.
It prepares the future compositional boundary for sucrose hydrolysis.
Existing local and candidate binary dissolution experiments and their
records, snapshots, property functions and transaction authorities are
unchanged. The existing Physics reference contract and its rejection of
finite hydrolysis remain unchanged. No unmerged Physics dependency.

Import directly from src/sim/chemistry/compositional-reactions.ts. Do
not export its runtime via the chemistry barrel, which Physics imports.
See CANDIDATE_PHYSICAL_DISSOLUTION.md, ATOMIC_SUCROSE_DISSOLUTION.md,
THERMOCHEMICAL_REFERENCE_MIGRATION.md and
CONSISTENT_SOLUTION_THERMOCHEMISTRY.md for physical and scientific limits.

## Versioned compositional representation

AqueousComposition is a version-1 descriptor with kind
aqueous-carbohydrate-composition-proposal, phase liquid-solution,
reference {schemaVersion:1,referenceId:calorimetric-reference-candidate-v1},
temperatureMilliC exactly 25000, pressurePa exactly 100000, and one
componentsNg record with exactly four distinct species keys:

| Species | Role | Formula | Modeled mg/mol | ng per micromole |
|---|---|---|---:|---:|
| water-liquid | solvent | H2O | 18015 | 18015 |
| sucrose-aqueous | dissolved solute | C12H22O11 | 342297 | 342297 |
| glucose-aqueous | dissolved solute | C6H12O6 | 180156 | 180156 |
| fructose-aqueous | dissolved solute | C6H12O6 | 180156 | 180156 |

Each component is a bounded integer ng quantity, water positive and
others nonnegative. Total mass and each quantity use the merged
fine-resolution transport limit 2^50 ng. Total is computed by exact
BigInt summation, converted to safe number and canonical binary64 kg
only for the derived view. No stored total, pure materialId, massKg,
temperatureC, physical sample ID, separate solvent sample or additional
solute stocks. The descriptor is not itself an inventory holding.
Aqueous means dissolved solute, not pure liquid sugar. Glucose/fructose
remain distinct despite identical formula and mass. Fixed schema rejects
unknown species, duplicate representations and forged additional fields.
Runtime species identity (phase, rounded molar mass, atom counts) is
checked against the versioned contract. All inputs are structurally
validated, detached and frozen; JSON round-trips are deterministic.

The liquid-solution phase is an intended compositional model, not a
validated liquid-phase equilibrium or solubility assertion. No physical
concentration bound for mixed solutions has been scientifically
established. Even extremely water-poor numerical fixtures are allowed
as matter-only proposals; they do not establish feasible dissolved
states. Reference endpoints alone do not establish phase stability or
energy support. Unsupported heat capacity, density, volume, finite
excess enthalpy and finite enthalpy are explicitly null, not zero.
No physical solution thermal property is fabricated or reused from a
binary or pure material.

## Exact reaction extent and element accounting

Reuse the fixed merged SUCROSE_HYDROLYSIS equation, requiring its exact
species and unit coefficients and independently checking atom and molar
mass balance. No caller-authored equation, product totals, phase
substitution or heat number. Sucrose(aq) + water(l) -> glucose(aq) +
fructose(aq). For positive integer extent e micromol, consume e*342297 ng
sucrose and e*18015 ng water, produce e*180156 ng of each hexose.
1 micromole corresponds to the modeled integer mg/mol in ng.
Multiplication, addition, subtraction, reactant limits and total checks
use BigInt. No fractional extent, clipping, silent rounding or legacy
1/1024 kg mass grid. Inputs need not consist of whole micromoles;
arbitrary canonical integer-ng residuals are retained exactly.

For actual component mass n_i ng, molar mass M_i mg/mol and a_i(E)
atoms, atom-moles are sum(n_i*a_i(E)/(M_i*1e6)).
Choose common denominator D=lcm(M_i)*1e6; sum exact BigInt numerators
n_i*(lcm/M_i)*a_i(E). Return common denominator and each numerator as
decimal strings so exact values (potentially above safe JS integer
range) survive JSON. This is exact modeled atom-mole accounting using
rounded molar masses, not exact isotope mass. Compare before/after
numerators and total mass, independently of the fixed reaction's
stoichiometric equality. Independent tests cross-multiply a separate
product-denominator oracle using literal formula/mass data. No floating
point energy or mass tolerance is needed for this integer descriptor.

planHydrolysisComposition takes a descriptor and a request with fixed
kind, explicit candidate reference stamp, extentMicromol, prospective
source (inventoryLifecycleId, expectedRevision, sampleId, ownerId),
destinationOwnerId and capacity. The existing merged reference guard
validates stamps; only candidate reference is accepted here, even
though legacy formal Hess arithmetic is supported elsewhere. A matching
reference is not permission to combine physical holdings.

Capacity describes the proposed output only: totalMassNg, exact
componentMaxNg keys, minimumRetainedWaterNg >=1. Require consistent
reserve bounds, all output component and total limits, including prior
hexoses. Reactant maximum is min(floor(sucroseNg/342297),
floor((waterNg-minimumRetainedWaterNg)/18015)). Report this reactant
maximum and its limiting species, not a capacity- or kinetics-limited
conversion. Reject requested extent above maximum or product capacity;
never choose a smaller amount automatically. Capacity is not proof of
free actual destination capacity or physical volume.

Receipt-like proposal includes before/after derived views, consumed and
produced component masses, prospective lineage, exact residuals,
status blocked-missing-physical-energy-contract, executable:false,
energy finiteReactionHeatJ:null, heatSettlement:null,
productionCompatible:false. It is not a transaction receipt. There is
no committed revision, allocated successor ID, thermal change or
authoritative source retirement. Proposal lineage describes a potential
whole composite replacement: source retired and new successor allocated
only in a future approved atomic execution. Preserve retained solvent,
unreacted sucrose and existing products in that successor, not duplicate
input or create free component samples.

## Read-only candidate source projection

projectCandidateComposition validates the existing candidate sample
using describeCandidateSolution, projects its actual component masses
to a matter-only descriptor with zero hexoses, and never edits or
migrates the original. Local-direct records fail the candidate validator.
Projection deliberately drops physical binary Cp/density/enthalpy:
those cannot justify the proposed mixed state.

planCandidateInventoryHydrolysis(inventory, request) additionally
observes an existing actual candidate sample through its dedicated
read-only getter, checks requested current revision, sample ID and owner,
then rechecks revision and record identity after planning. This records
sourceObservation.sampleMatched:true. It is not a new authority or
proof of lifecycle ID, owner permission, actual free destination
capacity or provenance. The caller's lifecycle ID remains an explicit
unverified declaration. Generic composition proposals do not verify
even sample matching. No raw inventory capability is granted, no restore
copy is created by this adapter, no destination ID is allocated.
The entire candidate source snapshot, owner views, cursor, temperature
and revision remain unchanged. The existing local, candidate and
ordinary inventory modes remain isolated. Raw proposal descriptors are
not accepted by inventory, pure-material combine/thermal or global
energy-budget interfaces. No conversion or exchange of energy.

Example after an actual candidate dissolution commit (source ID and
revision obtained from that inventory, lifecycle identity supplied by
trusted controller):

```ts
const source = {inventoryLifecycleId:'experiment:1',
  expectedRevision:inventory.revision, sampleId:receipt.solution.sampleId,
  ownerId:receipt.solution.ownerId};
const proposal = planCandidateInventoryHydrolysis(inventory,{
  kind:'plan-aqueous-sucrose-hydrolysis',
  reference:{schemaVersion:1,referenceId:'calorimetric-reference-candidate-v1'},
  extentMicromol:500,source,destinationOwnerId:'proposed:product',
  capacity:{totalMassNg:2e12,minimumRetainedWaterNg:1,
    componentMaxNg:{'water-liquid':2e12,'sucrose-aqueous':2e12,
      'glucose-aqueous':2e12,'fructose-aqueous':2e12}},
});
```

For 1 kg solvent, 342297000 ng sucrose, existing 7 ng glucose and
11 ng fructose, extent 500 micromol consumes 171148500 ng sucrose
and 9007500 ng water, produces 90078000 ng of each hexose. Output
999990992500 ng water, 171148500 ng sucrose, 90078007 ng glucose,
90078011 ng fructose; total 1000342297018 ng unchanged. Actual
candidate-source test first creates a supported isolated 1 g sucrose /
1 kg water binary sample, then observes and proposes a 500 micromol
conversion without any actual hydrolysis. Test diagnostics
GAIA_COMPOSITION_PARTIAL and GAIA_COMPOSITION_ACTUAL_SOURCE record
the proposal and independently reconstructed exact residuals; the
second includes actual unchanged snapshots. These are simulations
and matter projections, not measured real chemistry.

## Physical energy gate and future atomic execution

assertPhysicalHydrolysisSupported uses the merged finite-hydrolysis
reference guard, which currently always rejects. There is no physical
hydrolysis execution function, even if a caller supplies heat or an
approval flag. The existing candidate formal aqueous reference reaction
is -14930 J/mol, NOT a finite mixed-solution heat value. Even isothermal
25 C endpoints require the difference in actual initial/final finite
excess enthalpy. No assumption that mixed excess is zero, no extrapolation
of the binary sucrose polynomial into the product, no arbitrary energy
correction, no pure Cp summation or reused binary density. The direct
buffered hydrolysis measurement and separate binary/mixed property
evidence discussed in the merged reference docs do not establish a
validated mixed-solution heat contract. No new scientific property fit
or production migration.

Before an actual transaction can be designed, Physics must establish
a reviewed common reference plus finite mixed-composition enthalpy
and validity domain (residual sucrose, glucose/fructose interactions,
solvent activity, phase limits, Cp and density/volume as needed).
Architecture must explicitly approve the executor and reference policy.
Chemistry must bind actual lifecycle identity, current revision,
source ID/owner and exact component record; check destination authority
and actual free capacity including all holdings; replan from actual
components. Validate positive retained solvent and applicable phase/
concentration limits, actual thermal participants and finite authorized
energy sources/destinations with compatible reference stamps. Recompute
actual before/after formation, excess and sensible terms and settle
actual heat changes using the single Physics authority, no double
counting of solvent. Then stage full source retirement/new successor,
unreacted components, heat endpoints, owner indexes, allocation cursor,
revision and immutable lineage receipt, independently audit exact
component/element and physical energy closure, and commit once or reject
without changes. Preserve historical reference provenance and versioned
restoration. Do not treat a proposal as a reservation or re-apply it
as a transaction. No World, Biology, absorption, mixing, precipitation,
metabolic energy or actual hydrolysis in this sprint.

## Verification

Fourteen isolated tests cover exact independent elemental/mass accounting,
partial and complete conversion, solvent reserve, arbitrary integer
residuals, maximum range and overflow, fixed stoichiometry rejection,
component capacity, incompatible references, invalid endpoints, energy
and legacy physical rejection, prospective identity, actual read-only
candidate observation, stale/owner failures, local rejection, immutable
JSON replay and 64 deterministic sequential proposal pairs.
Run npm test, npm run typecheck and npm run build. See PR for actual CI.
