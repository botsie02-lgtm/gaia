# Physical nutrition foundation — Specialist Sprint 006

Independent opt-in ingestion, not automatic feeding in World. The same
PhysicalConsumption owns all physiological state, drinking sequences,
water-turnover cursors and feeding sequences. PhysicalInventory remains
the sole matter store. No digestion, absorption, metabolism, heat production,
work, fatigue recovery, healing, waste generation or renewable supplies.

## Scientific scope and reference data

Only ideal pure, food-grade crystalline sucrose is modeled as food, with
explicit solid phase. It is a carbohydrate, not a complete diet. The
versioned profile sucrose-crystal-v1 applies only to the explicitly
registered biological profile sucrose-digesting-omnivore-v1. That is a
scenario eligibility label for an organism capable of digesting sucrose,
not an assertion that every organism or even every omnivore can do so.
It does not simulate sucrase activity, tolerances, real safe doses or
digestive capacity. The source controller must authorize purity, safety
and access; material identity by itself is not a food-safety certificate.

| Property | Model value | Basis |
|---|---:|---|
| Formula | C12H22O11 | PubChem CID 5988 |
| Molar mass | 342.30 g/mol | PubChem CID 5988 |
| Supported phase | solid | crystalline sucrose |
| Density | 1600 kg/m3 | rounded crystal density, not packed granulated bulk density |
| Specific heat | 1240 J/(kg K) | 424.30 J/(mol K) at 298.15 K / 0.34230 kg/mol, rounded |
| Carbohydrate mass fraction | 1 kg/kg | ideal pure disaccharide, no free water or other nutrients |
| Gross reference combustion energy | 16490000 J/kg | magnitude of standard combustion enthalpy -5643.4 kJ/mol / 0.34230 kg/mol, rounded |
| Reference food energy | 16000000 J/kg | rounded sucrose-specific Atwater factor 16 kJ/g by weight |
| Metabolic energy credited by ingestion | 0 J | no conversion implemented |

References:
- [PubChem, Sucrose CID 5988](https://pubchem.ncbi.nlm.nih.gov/compound/Sucrose):
  formula, solid identity, molar mass and density (rounded 1.6 g/cm3).
- [NIST Chemistry WebBook SRD 69, Sucrose, condensed-phase thermochemistry](https://webbook.nist.gov/cgi/cbook.cgi?ID=C57501&Mask=2):
  Putnam and Boerio-Goates (1993), solid heat capacity at 298.15 K;
  Ponomarev and Migarskaya (1960), reanalysis Cox and Pilcher (1970),
  standard combustion enthalpy -5643.4 +/- 1.8 kJ/mol.
- [FAO Food energy — methods of analysis and conversion factors (2003), chapter 3, table 3.4](https://www.fao.org/4/y5022e/y5022e04.htm):
  rounded specific ME factor by weight for sucrose, 16 kJ/g (3.87 kcal/g,
  Merrill and Watt 1973). kJ values are rounded in the source; use the
  stated kJ convention rather than recomputing from the kcal column.
- [FAO Food Composition Data, chapter 4](https://www.fao.org/4/y4705e/y4705e09.htm):
  sucrose among glucogenic sugars for human digestion.

The constant density and cp are approximations around reference conditions,
not temperature-dependent or phase-equilibrium models. The sucrose
combustible flag denotes fuel potential only, not an enabled reaction.
Existing wood, stone, charcoal, ash and water definitions are unchanged;
none is accepted by the food profile. The chemistry species registry
remains unchanged, so sucrose is not yet a reaction-planner species.

Gross reference combustion content and reference food energy are **two
different descriptions of the same ingested mass**, not additive energy
reservoirs. Gross content is a conditional reference reaction enthalpy
magnitude, not current sensible heat or a claim about actual oxidation.
The FAO factor estimates dietary energy, not a measured individual's
metabolic yield. Neither quantity is credited to any body or environmental
energy store. No oxygen is available by implication. Temperature remains
unchanged; sensible energy uses the existing catalog cp and reference.
The normalized hunger coefficient is entirely synthetic and independent
of both reference-energy values.

## Registration and API

Use the existing three/four-argument initialize forms unchanged. An
optional fifth argument registers nutrition:

```ts
import { PhysicalInventory } from '../src/sim/inventory/index.js';
import { createBiologicalState } from '../src/sim/biology/index.js';
import { PhysicalConsumption, SUCROSE_FOOD_PROFILE as F } from
  '../src/sim/biology/consumption/index.js';

const inventory = PhysicalInventory.initialize([
  { ownerId: 'deposit:5', materialId: 'sucrose', phase: 'solid',
    massKg: 0.375, temperatureC: 25 },
]);
const consumption = PhysicalConsumption.initialize(inventory, [], [{
  agentId: 2, config: { capacityKg: 0.5, thirstReliefPerKg: 1 },
  physiology: createBiologicalState({ hunger: .75, thirst: .75, fatigue: .25, condition: .875 }),
}], undefined, {
  sources: [{ sourceOwnerId: 'deposit:5', foodProfileId: F.id }],
  individuals: [{ agentId: 2, biologicalProfileId: F.biologicalProfileId,
    capacityKg: 0.5, hungerReliefPerKg: 2 }],
});
const receipt = consumption.feed({
  kind: 'feed', agentId: 2, foodProfileId: F.id, sourceOwnerId: 'deposit:5',
  sequence: 1, expectedInventoryRevision: inventory.revision, massKg: 0.125,
});
```

This splits .125 kg into digestive-food:2 and leaves .25 kg at the source.
Hunger drops .75 -> .5; thirst, fatigue, condition and drinking sequence
are unchanged. Gross reference content of the transferred portion is
2061250 J; reference food energy 2000000 J; metabolic credit exactly 0 J.
These are synthetic fixture quantities, not dietary recommendations.

Source registration is separate from water-source registration. Canonical
deposit/agent/hub/structure owners may be registered for the food profile;
a source can be empty or hold other material. Only matching material/phase
is selected. An owner may be explicitly registered in both registries,
but each operation independently checks its own registry and material.
No body-water, waste-water or digestive-food owner is a food or drinking
source. One nutrition registration per existing individual registers a
unique derived digestive-food:<agentId> owner, including empty holdings.
Existing valid sucrose holdings can be registered at bootstrap; no matter
is seeded automatically. Capacity and relief rate are scenario config.
getNutrition returns immutable eligibility/config/cursor, not physiology.
digestiveMassKg reads current actual samples. No independent mass balance
or physiological copy is maintained.

## Transfer, relief and receipt contract

FeedingRequest retains its previously defined shape. The food profile ID
determines material and phase. Validate kind, individual eligibility,
source registration/profile, positive grid mass, capacity, next feeding
sequence and expected current inventory revision. The existing consumption
planner is generalized for matching material/phase, with unchanged drinking
and turnover semantics. All-or-nothing; select samples by ascending stable
ID, move whole samples unchanged and split at most one final partial sample.
No cross-material or phase conversion. Preserve temperature and phase.
PhysicalInventory.transact supplies atomicity and conservation checks.
Precompute the candidate physiological successor and receipt; publish only
after the one physical commit succeeds. Failed validation or late split
failure leaves both paired snapshots, IDs, revision and both sequences
unchanged.

Mapped hunger relief = min(1, ingestedKg * hungerReliefPerKg).
Actual relief = prior hunger minus clamped next hunger. Zero relief
(including saturation) still retains all committed mass. No extra need
progression, healing, fatigue recovery, work or thermal credit.

Receipt identity is (kind, agentId, sequence) within one inventory
lifecycle. Drinking continues to use getBody(agentId).lastSequence;
feeding uses getNutrition(agentId).lastFeedingSequence. Each starts
at zero and accepts exactly next = last + 1. Both may independently have
sequence 1, but cannot be replayed within their kind. No sequence is
consumed by a rejected request. An actual new request with a new
sequence transfers new mass. Water turnover uses its separate interval
cursor and affects neither sequence. All successful positive consumption
transactions use one shared inventory revision each, ensuring stale
contention rejects even across kinds. A caller can retry the same
failed sequence against a fresh revision, but must not relabel a
previously committed request. No receipt-application API; the receipt
records already applied relief. It includes kind/status, agent, sequence,
revision, profile IDs, source/digestive owner, material/phase, kg,
movements, carbohydrate kg, gross/reference food energy J, zero metabolic
credit, mapped/actual relief and resulting physiology.

The existing 1/1024 kg exact grid is retained; positive selected samples
and requested masses, nonnegative capacity, safe integer quanta.
Off-grid decimal quantities are rejected, not rounded. Finite
nonnegative hunger coefficient, finite capacity times coefficient,
reject positive mapping underflow. Maximum mass times the fixed
reference factors remains finite (metadata is ordinary double precision).
Inventory's existing split/energy checks still apply, including numerical
and allocation failure. No real physiological parameter range is implied.

## Snapshots and continuation

Version-1 consumption snapshots preserve their exact shape when nutrition
is absent. Enabled snapshots add nutrition: {version:1, sources,
individuals}, canonically sorted and detached/frozen. Individuals contain
eligibility, owner, capacity, relief coefficient and feeding cursor.
The existing bodies array remains the sole physiology and drinking-cursor
authority; waterTurnover remains unchanged. Restore validates matching
inventory revision, profile/registry, derived owners, capacities and
nonnegative safe cursors. Sum of all committed drinking and feeding
sequences cannot exceed inventory revision (other transactions may
account for the difference). Paired JSON restore reproduces receipts
and successor snapshots for identical inputs. This is structural
validation of trusted saves, not authentication or crash-safe recovery.
Never strip the optional field or restore enabled saves in older
software that ignores it. The registry is privileged; direct raw
inventory operations must not bypass body/digestive/waste capacity,
ownership or receipt rules. No second authority.

## Demonstration and tests

Run npm test or compile the simulation then node --test
tests/physical-nutrition.test.mjs. The finite fixture starts with .375 kg
sucrose at two temperatures, .5 kg water and 2 kg unrelated wood.
Two individuals have .5 kg food-retention capacity, synthetic relief 2/kg
and hunger .75. Expected sequence:

| Attempt | Agent | Committed kg | Source kg | Agent 2 retained kg | Agent 3 retained kg | Revision |
|---:|---:|---:|---:|---:|---:|---:|
| 1 | 2 | .1875 | .1875 | .1875 | 0 | 1 |
| 2 (insufficient .25 request) | 3 | 0 | .1875 | .1875 | 0 | 1 |
| 3 | 3 | .125 | .0625 | .1875 | .125 | 2 |
| 4 | 2 | .0625 | 0 | .25 | .125 | 3 |
| 5 (exhausted) | 3 | 0 | 0 | .25 | .125 | 3 |

Test prints GAIA_PHYSICAL_NUTRITION from actual execution, checks
unchanged rejected paired boundaries, exact per-material mass, gross
reference content derived independently from total sucrose, compensated
sensible-energy discrepancy <= 1e-12 relative, and repeated full snapshot
equality. Other tests cover source contention (stale loser and insufficient
retry), partial/whole identities, full capacity, no automatic digestion,
incompatible profiles/owners/phases, actual staged transaction rollback,
mixed drinking/feeding/turnover, numerical limits, zero relief, paired
restoration and disabled snapshot shape. The existing materials test's
exact catalog list, data-quality predicate and combustible predicate are
extended for the sixth entry; all existing material expectations and
other assertions and tests remain.

## Integration contract and audit boundaries

No World, model, UI, agent policy, inventory internal or QA algorithm
changes. Existing initialization does not enumerate all catalog
materials for bootstrap; physical World still seeds only its authorized
wood/stone and opt-in water sources. No sucrose is spawned automatically.
Old material records and snapshots retain their definitions.

The existing consumption-audit.ts enumerates wood/stone/water/charcoal/ash
explicitly and rejects any other material at its membership guard.
The additive MaterialId union requires a type-only widening of that tuple
at the includes call; the emitted JavaScript, runtime guard, enumeration,
report shape and algorithm are unchanged. turnover-audit.ts derives its
per-material sums from that observer, and physical-audit.ts assumes the
World resource projection. They are scoped to prior fixtures, **not valid
complete mass audits for nutrition-enabled inventories**. Sucrose is
rejected by the legacy observer rather than silently excluded. The new
nutrition tests verify that this fail-closed guard is preserved. Do not
claim their success proves nutrition conservation. The standalone nutrition
test independently enumerates actual samples, including sucrose, and
computes gross reference content from the actual mass, not from receipts.
QA should implement a separate adjacent-boundary ingestion observer,
including digestive owners, registered sources, all actual material IDs,
stable identity and movements, independent relief and cursor checks.
Existing baseline audit algorithms and their report shapes are untouched.

Future World integration should opt in, explicitly allocate finite
food sources with stable identities, profile and access/temperature/
safety authorization, register digestive owners for eligible individuals,
and expose only observed/remembered food opportunities and own capacity
to the policy. Integrate feeding into the existing stable-ID resolved
action boundary (one actual action per individual per tick). After
successful feed, record receipt/event once; then turnover if enabled,
then advanceIndividual exactly once for elapsed actual activity, then
adaptive feedback. Do not apply receipt relief again. Retain failed-tick
latch semantics from WORLD_ADAPTIVE_SURVIVAL.md; a partial tick is not a
restorable boundary. Persist paired snapshots and time/profiles. Extend
QA, inspectors, ownership checks and legacy-mode regressions before
enabling any live feeding. Do not introduce automatic food renewal.

## Scientific limits and future digestion/metabolism

Retained food is a temporary accounting compartment; capacity eventually
fills, even as hunger returns. There is no modeled mouth, gut, digestion,
absorption, nutrient deficiency, body composition, metabolic rate or energy
conversion. Sucrose is an incomplete nutrient source; neither energy
reference nor hunger relief implies survival or validated nutrition.
The current material/phase model does not ensure safe temperature,
contaminant levels, allergies, enzyme availability or species dose limits.

Future work with Chemistry & Materials and Physics must establish
validated species-specific nutrient profiles, H/N and other element
identities, digestive compartments, water/reactant inputs, enzyme
kinetics and nutrient absorption; actual balanced transformations
including sucrose hydrolysis with accounted water, oxidation with finite
oxygen, glucose/fructose and other products, waste and transport.
Use explicit chemical energy and sensible heat reference conventions
and account for work, heat and energy storage; do not credit gross
combustion or dietary-reference energy directly or count it twice.
PhysicalInventory needs atomic transformation support before consuming
reactants or creating products; no deletion or fictitious metabolism.
No automatic waste handling or food replenishment is supplied here.
