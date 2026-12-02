# Atomic sucrose dissolution — Specialist Sprint 010

## Supported scope

One explicitly authorized, isolated laboratory experiment over a single
PhysicalInventory. Pure crystalline sucrose and pure liquid water form
one binary solution at 25 C and nominal 100 kPa; separate actual warmer
liquid water provides the finite heat demand. No rate, kinetics,
precipitation, evaporation, mixing with existing solutions, automatic
digestion, or World integration. There is no grant of biological energy.

Read SOLUTION_DISSOLUTION_PHYSICS.md for the merged reference data,
property correlations and concentration restrictions, and
FINE_RESOLUTION_COMPARTMENT_TRANSPORT.md for canonical integer-ng
representability.

**Scientific boundary:** the measured local dilute dissolution
approximation is +6140 J/mol (Ramos et al., 2005, DOI
10.1016/j.ijpharm.2005.04.027; corroborating Gao and Rytting, 1997).
The current registry's solid/aqueous formation values imply +2060
J/mol instead. The 4080 J/mol discrepancy is not a correction energy
or an available source. The merged pure planner returns
executable:false and energy.couplingSupported:false; it is not a
transaction authority and its local convention cannot be coupled to
the current global formation ledger. This PR does not change either
flag or the Physics planner. The explicitly isolated executor below
settles only the local direct calorimetric experiment with actual
physical sensible-heat loss. It does not use planEnergyBudget or
referenceChemistry accounts, because that would combine incompatible
conventions. Physics must reconcile the data before any shared ledger,
migration to a normal inventory, solution-aware reaction or metabolism.

## Versioned physical representation and isolation

The same PhysicalInventory class owns the experiment, with one revision,
one monotonic sample allocator and one owner index. Pure records use
their existing representation. The composite record has version 1,
kind binary-sucrose-water, model binary-sucrose-water-v1, explicit
energyConvention local-direct-dissolution-reference, sampleId, ownerId,
solventWaterNg, dissolvedSucroseNg, shared temperatureMilliC and
pressurePa. The kind denotes a binary liquid solution, not a pure
materialId. No independent massKg, totalMassNg, component sample IDs or
duplicated holdings. Component identities are water-liquid and
sucrose-aqueous, fixed by this version. Derived solution properties are
computed by describePhysicalSolution, which delegates to the merged
describeSucroseSolution. It verifies supported identities/reference,
positive bounded components, saturation and dilute domain, positive
finite solution-specific heat capacity and density. Total mass is
derived from component masses only. Solvent is not independently added
to the solution heat capacity. Cp and density are the existing Castro
et al. (2019) engineering approximations, not new fitted data or a
substitution of pure-water/solid-sugar Cp. No temperature setter for
solutions; this experiment holds the solution at the reference endpoint.

Bootstrap uses initializeSolutionExperiment(pureSamples, config) with
four distinct solution:<token> owners for crystals, pure solvent, warm
pure-water heat source and composite products. No foreign owner or
physical source is inferred. Product capacity is explicitly finite in
integer ng and includes both components of all actual products.
Only pure registered samples can enter at initialization; no solutions
are conjured by an operation or a new account. Configuration is detached
and frozen. The caller is a trusted controller and must establish actual
access, separation of the warm reservoir from the solvent, pressure,
purity and feasible heat transport. Namespaces are an authority contract,
not hostile-code authentication.

Experiment records are exposed solely through getExperimentSample,
forExperimentOwner and solutionSnapshot. Snapshot version 2, kind
isolated-sucrose-dissolution, contains a single ordered list of actual
pure/composite records, config, revision and allocation cursor.
No separate authoritative component stocks or cached totals. Owner
membership includes both kinds of sample; views are derived and frozen.
No generic legacy get, forOwner, snapshot, transact, transformCarbon
or transformCarbonCoupled is allowed anywhere in this mode, including
before a solution exists. This deliberate stronger quarantine prevents
legacy code and observers from seeing a partial mass ledger or using
the local heat source in a global reaction. Legacy restore rejects
version 2; no adapter to version 1 exists. Composite records have no
pure materialId, massKg or temperatureC, so raw generic thermal,
combine and global energy-budget sample validation rejects them too.
No existing audit scope or Physics/Biology interface is weakened.
The runtime solution adapter is imported directly, not through the
chemistry barrel, to avoid a Physics/chemistry initialization cycle.

## Request and actual settlement

Example (imports use .js extensions):

```ts
import { PhysicalInventory } from '../inventory/index.js';
import { describePhysicalSolution } from './physical-dissolution.js';
const config = {
  crystalOwnerId: 'solution:crystal',
  solventOwnerId: 'solution:solvent',
  heatOwnerId: 'solution:heat',
  productOwnerId: 'solution:product',
  productCapacityNg: 3_000_000_000_000,
  pressurePa: 100000 as const,
};
const inv = PhysicalInventory.initializeSolutionExperiment([
  { ownerId: config.crystalOwnerId, materialId:'sucrose',
    phase:'solid', massKg:.002, temperatureC:25 },
  { ownerId: config.solventOwnerId, materialId:'water',
    phase:'liquid', massKg:1, temperatureC:25 },
  { ownerId: config.heatOwnerId, materialId:'water',
    phase:'liquid', massKg:.01, temperatureC:30 },
], config);
const receipt = inv.dissolveSucroseLocal({
  kind:'dissolve-sucrose-local', expectedRevision:inv.revision,
  crystalSampleId:1, solventSampleId:2, heatSampleId:3,
  crystalOwnerId:config.crystalOwnerId, solventOwnerId:config.solventOwnerId,
  heatOwnerId:config.heatOwnerId, productOwnerId:config.productOwnerId,
  requestedDissolvedNg:1_000_000_000,
});
const properties = describePhysicalSolution(receipt.solution);
```

The request selects one crystal sample, one whole solvent sample and one
disjoint actual heat-source sample. The entire selected solvent mass
goes into the single composite, and its old sample ID retires. Actual
available mass is decoded using the merged canonical fine transport
codecs; no normalization or arbitrary conversion to the ingestion grid.
All components, each pure sample and product capacity are bounded by
2^50 ng. Partial crystal depletion uses transportSplitKg and requires
the actual subtraction to leave the canonical integer-ng remainder,
with movement resolution checked by the existing helper. Exhausted
crystal IDs retire; otherwise retain the original ID, material, owner,
phase and temperature. Insufficient crystal may limit conversion as in
the merged planner; insufficient energy or destination capacity rejects
instead of silently changing the requested heat/concentration boundary.
Positive product is assigned the next ID. No partial solvent split in
this first experiment; choose the actual finite solvent aliquot at
bootstrap. No arbitrary concentration extrapolation: energy-budget
mode requires dissolved mass / solvent mass <= 0.001. Initial feeds and
solution exactly 25 C (25000 milli-C), source initial and final within
25–30 C, pressure exactly 100 kPa nominal. The selected hotter water
must have enough sensible heat above 25 C; the actual endpoint must be
strictly cooler, not colder than the solution. Source owner, mass,
phase and ID stay unchanged. No heat account, correction credit,
arbitrary energy request or spendable energy is created.

The planner computes its direct local energy demand at 25 C
Q = (dissolvedNg / 1e12 / 0.342297) * 6140 J. Feed and solution sensible
increments relative to 25 C are exactly zero; the solution-specific Cp
and density are still validated and derived, not a pure-material
substitution. The actual separate warm water loses Q under its
constant catalog Cp. Compute candidate T_after = T_before - Q/(m*Cp)
and recheck the representable temperature difference and source loss
against the local demand. No sensible heat is removed from the same
solvent twice. Compare actual staged records independently using exact
integer-ng component equality (hence elemental C/H/O conservation)
and actual source heat loss with 64 machine epsilons relative to the
movement scale, not an absolute-temperature or large-reservoir energy
tolerance. Reject rounding, noncanonical splits, unresolved heat,
finite source shortage, capacity shortage, nonpositive conversions,
unsupported reference or allocation/revision errors. This deliberately
strict tolerance rejects some physically reasonable small changes in
large heat reservoirs; it is not arbitrary precision, measured accuracy
or a numerical correction budget. No volume model or internal-energy/PV
work inference; conditional constant-pressure enthalpy accounting only.
The model assumes heat exchange from hotter water to a 25 C endothermic
process; no conductance/rate, apparatus or second-law proof is supplied.
Experimental heat and Cp uncertainty is not propagated.

Prepare validated pure remainders, cooled actual source, composite,
receipt and allocator successor before publication. Independently
verify staged component and local energy deltas. Recheck revision,
then publish all touched records and owner indexes once; advance
allocator and revision exactly once. The receipt retains source IDs,
before/after records, new solution, retired IDs, plan, properties,
actual local demand and loss, residual and component residuals. The
conditional pure planner nested in the committed receipt remains
non-executable as an independent plan. There is no receipt reapplication.

## Restoration, rollback and verification

Persist the entire version-2 snapshot at a quiescent boundary. It
includes the actual cooled heat source alongside every composite and
remaining pure sample; there is no separate mutable heat account.
restoreSolutionExperiment revalidates configuration, canonical pure
masses/owners, every solution reference and property, positive components,
unique IDs across pure/composite records, cursor bounds and capacity.
Because only positive solution formation can commit and no solution can
leave this experiment, solution count equals revision. Old schema and
legacy inventory behavior remain unchanged. Restore is trusted
structural restoration, not proof of history or an authenticated save;
do not run two authoritative copies. No solution-aware legacy transfer,
heat contact, combine, migration, precipitation or World support.
Ordinary and coupled graphite execution is deliberately inaccessible
in this isolated mode even for pure records. No standalone solution
mutation API.

The primary test consumes 1 g of crystal from a 2 g sample, allocates
1 kg of solvent to a 1.001 kg composite at 25 C, and cools 10 g of
separate water from 30 C to approximately 29.5710751088 C. Conditional
local demand is approximately 17.937638951 J. The test emits
GAIA_ATOMIC_DISSOLUTION from actual adjacent snapshots and independent
component/element and local energy ledgers. Tests also exercise whole
crystal depletion, capacity over multiple products, insufficient and
unrepresentable heat, concentration/temperature limits, canonical
remainders, disjoint owner/ID permissions, allocator exhaustion,
stale replay, deterministic paired restore/continuation and direct
legacy/global/observer rejection. See the PR for actual CI results.

## Future integration gate

A future general solution record must support actual multicomponent
solute and solvent identities under a single shared thermal state,
compatible mass/volume/capacity, mixing and phase properties and a
reconciled reference convention. Dissolved sucrose hydrolysis consumes
both solute and solvent and yields glucose/fructose; the resulting
mixture is no longer a binary sucrose-water solution and must not use
this Cp or solubility model. Absorption/transport must move actual
authorized components and solvent with representable remainders,
separate finite compartment capacities and synchronized inventory,
physiology and processing cursors. No automatic conversion from the
local reference record to global formation enthalpy, no arbitrary
correction energy or pure-liquid sucrose alias. Physics must first
establish compatible reference data and validate energy settlement;
QA must audit the actual adjacent solution and thermal boundaries;
Biology must coordinate protected owner and ingestion grid migration.
No biological authority or agent changes in this PR.
