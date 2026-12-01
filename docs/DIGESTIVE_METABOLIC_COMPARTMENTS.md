# Digestive and metabolic compartments — Specialist Sprint 008

Independent read-only planning foundation, based on main 6df0ca8. No
transformation executor, World activation, inventory, material, chemistry,
consumption authority or physiological progression change. This document
extends the future integration contracts in PHYSICAL_NUTRITION.md,
PHYSICAL_CONSUMPTION.md, PHYSICAL_WATER_TURNOVER.md, CHEMISTRY.md and
WORLD_FEEDING.md. It does not supersede the current ingestion rules.

## Authority and compartment identities

One eligible individual, explicitly registered under the existing
sucrose-digesting-omnivore-v1 scenario label, has the following compartments.
This is an accounting architecture, not an anatomical human model.
Every owner has a finite registered mass capacity in exact integer
nanograms for planning, including explicitly empty owners. Existing
body-water and digestive-food capacities must agree with PhysicalConsumption
before integration. New roles are optional; absence is NOT infinite space
or an implicit environmental sink. Owner IDs derive from positive safe
integer agent IDs; no aliases, cross-agent transport or duplicate roles.

| Role | Owner identity | Allowed chemical species | Current catalog material mapping |
|---|---|---|---|
| digestive-food | digestive-food:<agentId> | sucrose-solid | sucrose, solid |
| body-water | body-water:<agentId> | water-liquid | water, liquid |
| digestive-solvent | metabolism-digestive-solvent:<agentId> | water-liquid | water, liquid; new owner not live |
| digestive-lumen | metabolism-digestive-lumen:<agentId> | sucrose-aqueous, glucose-aqueous, fructose-aqueous | none |
| absorbed-nutrients | metabolism-absorbed-nutrients:<agentId> | glucose-aqueous, fructose-aqueous, water-liquid | only pure water currently mapped |
| oxygen-supply | metabolism-oxygen-supply:<agentId> | oxygen (gas reference) | none |
| metabolic-water | metabolism-metabolic-water:<agentId> | water-liquid | water, liquid; new owner not live |
| metabolic-carbon-dioxide | metabolism-metabolic-carbon-dioxide:<agentId> | carbon-dioxide (gas reference) | none |
| water-output | metabolism-water-output:<agentId> | water-liquid | water, liquid; new owner not live |
| carbon-dioxide-output | metabolism-carbon-dioxide-output:<agentId> | carbon-dioxide (gas reference) | none |

The last two are finite receiving compartments, not disappearance or
release into an unmodeled atmosphere. Existing registered waste-water:<id>
is an independent pure-water turnover destination, not a digestive solvent,
oxygen source or product outlet. Shared waste is not attributable to one
individual merely by observation. No conversion of metabolic-water to
potable water or old grid waste is authorized. Environmental transport,
actual oxygen acquisition, gas pressure, solution volume, shared tanks and
entity lifecycle require a subsequent explicit controller contract.

PhysicalInventory remains sole matter authority; PhysicalConsumption
remains sole physiology/ingestion/turnover authority. The read-only
observePhysicalCompartments(inventory, consumption, agentId) captures
existing actual sample IDs, material/phase, temperature, kg, exact ng,
capacity and revision. It checks the paired authority views and indexes
and optionally observes registered turnover waste (whole owner; null
capacity denotes no configured physical cap, not unlimited planner space).
The current physical mapping is only sucrose-solid -> solid sucrose and
water-liquid -> liquid water. No aqueous/gas species are invented.
Matching revisions are structural, not authentication of same-world pairing.
Caller owns the quiescent paired boundary. It reads a full consumption
snapshot for registry validation, not a proposed production hot path.

The planning API accepts **only** a separately labeled hypothetical
boundary, with a supplied revision, agent ID and explicit contents of all
registered compartments. Even empty owners must be present, with [].
The physical observation is a different discriminated type and is rejected
by the planner. Hypothetical aqueous and gas quantities in tests are
deliberately supplied reference fixtures, NOT actual physical stock.
Neither the planner nor its state accepts a mutable inventory or writable
physiology. No hypothetical projection may be published as actual matter.
Each plan has temporary signed ng changes and projected compartments for
inspection/research only. Do not persist these as a parallel material ledger.
For later integration replace the hypothetical input with a validated
species/solution projection of authorized actual sample identities.

## Stages, authorization and rates

Ingestion remains PhysicalConsumption.feed: transfers crystalline food
and applies synthetic hunger relief once. This planner does not call it.
Dissolution is distinct and currently blocked, even when solid sucrose and
solvent are both available. Neither a phase relabel nor formal balanced
equation is a validated solution model.

For each interval the caller selects exactly one of the following stages.
Each supported stage requires its own registered permission/rate (no
default processing or authorization). Missing permission or zero rate
returns no movement. Each route is fixed to the same individual's explicit
registered owners, no arbitrary source/destination or phase override.

| Stage | Input and output | Rate units/hour |
|---|---|---|
| dissolve | future: crystal + solvent -> accounted solution | unsupported (0 only) |
| supply-digestive-solvent | body-water -> digestive-solvent | legacy mass quanta |
| supply-absorption-solvent | body-water -> absorbed-nutrients | legacy mass quanta |
| hydrolysis | aqueous sucrose + liquid water -> aqueous glucose + fructose in lumen | micromoles of reaction extent |
| absorb-glucose | lumen glucose -> absorbed glucose | ng |
| absorb-fructose | lumen fructose -> absorbed fructose | ng |
| oxidize-glucose | absorbed glucose + explicit O2 -> CO2 and water product owners | micromoles of extent |
| oxidize-fructose | absorbed fructose + explicit O2 -> CO2 and water product owners | micromoles of extent |
| remove-water | metabolic-water -> water-output | ng |
| remove-carbon-dioxide | metabolic-carbon-dioxide -> carbon-dioxide-output | ng |

No actual transport is executed, not even pure-water moves; future
permissions must be checked at the executor. The absorbed pool and
digestive-solvent pool must each contain a configured positive minimum
solvent mass to support the respective aqueous stage. Hydrolysis may
consume only water above the retained minimum. Absorption requires both
solvent pools; oxidation requires absorbed solvent. This minimum is a
provisional accounting guard, NOT solubility, concentration, osmotic
balance, solvent activity or a scientific minimum. Aqueous solute mass
excludes solvent; all water is separate and counted once. Real solution
transport may require co-transport of water, ions and energy. Gaseous
oxygen and CO2 are reference endpoint species, not actual dissolved gas
in tissue. No implicit oxygen or water from existence, time or hunger.
Water supply from the legacy body pool is deliberately whole-grid only;
future live operations must coordinate with PhysicalConsumption turnover
and must not bypass its ownership/registration/cursor contracts.

For an eligible stage, compute rate-limited units, floor to an integer
and clamp to each actual hypothetical reactant quantity and destination
capacity. Hydrolysis bounds lumen capacity by its NET mass increase:
one mole sucrose + .018015 kg water becomes two hexoses; the solute pool
grows .018015 kg/mol. Oxidation requires room for BOTH CO2 and water;
missing or full product destination reduces extent (possibly zero).
Absorption and removal transfer identical species/mass, retaining products
in their destination. No implicit sink. Exact integer deltas sum to zero;
the projected contents are revalidated against capacities and eligibility.
No rate debt is accumulated when a source or destination is exhausted.

## Numerical investigation

The legacy consumption grid is q = 1/1024 kg = 976562500 nanograms.
One ng is 10^-12 kg. The chemistry registry uses integer mg/mol; one
micromole of a species has exactly its molar-mass integer in ng. This
allows exact integer conservation without individually rounding species.

| One micromole of reaction extent | Hydrolysis ng | Glucose/fructose oxidation ng |
|---|---:|---:|
| sucrose consumed | 342297 | 0 |
| solvent water consumed | 18015 | 0 |
| hexose consumed | 0 | 180156 |
| oxygen consumed | 0 | 191988 |
| glucose produced | 180156 | 0 |
| fructose produced | 180156 | 0 |
| carbon dioxide produced | 0 | 264054 |
| product water produced | 0 | 108090 |
| Total input = output | 360312 | 372144 |

One mole of hydrolysis produces 0.180156 kg each hexose, not a multiple
of q. To make every individual term an exact multiple of q with integer
micromole extents, require extent divisible by lcm(q_ng/gcd(q_ng, term_ng)).
Hydrolysis minimum common extent is 976562500 micromoles = 976.5625 mol
(about 334 kg sucrose), oxidation 488281250 micromoles = 488.28125 mol
(about 88 kg hexose). Such batching is not a viable biological resolution.
Rounding each reaction term to the old grid would violate species/element
conservation. Do not do so. Even a complete conversion of arbitrary
grid-aligned sucrose stock need not divide exactly into micromoles;
retain the remainder, never erase it.

The proposed boundary uses positive safe integer ng stocks, capacities,
and rates, with BigInt intermediate products/divisions and exact delta
sums. Largest accepted per-compartment mass is MAX_SAFE_INTEGER ng
(~9007.2 kg), much narrower than the old grid's arithmetic range.
gridMassKgToNg validates exact legacy quanta then multiplies as BigInt;
reject outside safe ng range, never round a floating kg quantity.
reactionMassNg uses the same chemistry-derived integer molar mass.
This is one feasible *planning* resolution, not an approved replacement
of PhysicalInventory double kg, and not a universal precision guarantee.
Larger systems may need rational/BigInt or higher precision ledgers.
At integration verify kg-to-ng conversions for actual samples and staged
remainders with explicit exact/tolerance policy; old digestive-food
and body-water grid validators will need coordinated migration for any
off-grid remainder. Do not bypass or silently round them.

Supported reactions reuse SUCROSE_HYDROLYSIS, GLUCOSE_OXIDATION,
FRUCTOSE_OXIDATION and planReaction. Clamp exact integer extent first;
pass only the selected stoichiometric portion in moles to the chemistry
planner (not all compartment quantities). Verify returned extent, consumed
and produced quantities against the integer proposal within 32 machine
epsilons relative tolerance; reject nonrepresentable plans. Reference
double quantities/enthalpy are diagnostic, not an alternative mass
ledger. The integer proposal uses exact ng per term and checks exact
net mass; independent tests verify C/H/O using literal atomic counts.
Actual staged samples, remaining mass and energy must be validated by a
future executor. No material catalog, phase mapping or inventory precision
is changed.

## Timing, persistence and exactly-once contract

Use createMetabolismState(config, observedInventoryRevision) once at a
trusted origin (throughMs 0). Config fixes owner capacities, individual
profile, minimum solvent and permitted rate per stage; copies are frozen
and sorted. restoreMetabolismState validates version, config, derived
owner IDs, safe timing/revision and fractional budget. State has only
fixed-size config, throughMs, lastObservedRevision, carryStage and
carryNumerator (no masses, energy, physiology or receipt history).
No wall-clock or RNG.

planMetabolicInterval(state, hypotheticalBoundary, request) requires
startMs === throughMs, positive endMs > startMs, safe integer ms, and
request.expectedInventoryRevision === boundary.inventoryRevision >=
lastObservedRevision. The plan returns a candidate nextState; even
blocked or zero movement intervals have a candidate advanced time.
Repeated, overlapping, skipped, stale-revision or malformed interval
against the accepted successor rejects. A pure function cannot prevent
the caller from replaying the same old state; deterministic repeated
evaluation is intentional. No commit or automatic state advancement
occurs. Only a future trusted controller may accept exactly one
successor at a completed interval; bind it atomically to actual
transaction outcome (or explicit completed no-op), not to mere planning.
An aborted physical transaction must leave accepted cursor unchanged.
Paired checkpoint includes actual inventory and PhysicalConsumption
snapshots, accepted planning state, origin/time/config and completion
marker. Revision alone cannot authenticate an arbitrary boundary.
Do not treat a hypothetical proposal as an exactly-once physical receipt.

For the selected stage, rate*durationMs plus prior same-stage fractional
numerator divided by 3600000 yields whole-unit budget. Retain remainder
only if another whole unit is possible given current resource/capacity
bounds. Switching stages or blocked/exhausted processing discards carry.
This is rate scheduling, not accumulated mass or energy. Identical
inputs/intervals give identical output; subdivisions need not agree
if stage selection, limits or rounding opportunities differ. Each rate
is a scenario-defined upper bound, not kinetics or validated metabolism.
One-stage-per-interval prevents silently granting a full elapsed-time
budget to each stage simultaneously. Future concurrent stages need a
separate scheduling model.

## Future energy storage and expenditure contract (not implemented)

energy-contract.ts defines future-only store/settlement interfaces in J,
with explicit owner, finite nonnegative capacity, stored amount, revision
and interval identity. No instance, balance or credit method is supplied.
Future controller must require 0 <= storedBefore <= capacity and
0 <= storedAfter <= capacity, finite values, nonnegative actual credits,
debits and expenditures; no debit of unavailable storage (explicit
within-transaction ordering), and representable changes. Actual
storedAfter = storedBefore + actualStorageCredit - actualStorageDebit.
A store must arise from accounted initial energy and actual coupled
conversions; zero is the default proposal credit here, not proof of
actual availability. Every proposal has metabolicEnergyCreditedJ:0.

For a future coupled closed accounting boundary, using a common energy
reference and explicitly defined internal-energy/enthalpy and work
conventions, the signed actual chemical + sensible + stored changes
plus mechanical work out + heat out + other external energy out must
equal external energy in (include any additional reservoirs explicitly).
Do not count storage debit and its resulting heat/work twice. A valid
settlement must debit actual available chemical/external energy,
allocate heat/work/storage/loss once, and commit with the actual material
reaction and energy revision atomically. Refuse insufficient energy,
storage capacity, unsupported conversion, or unresolved numbers. Actual
usable work also requires a thermodynamic/free-energy and mechanism model;
reference enthalpy alone does not establish it. No invented ATP yield,
arbitrary conversion efficiency, storage credit or energy-based change
to hunger, fatigue, condition or legacy action energy. Ingestion gross
combustion and dietary reference metadata are not extra reservoirs; do
not add them to reaction release. Chemistry uses chemical standard
formation enthalpies at 298.15 K/100 kPa; current thermal reference is
different (see CHEMISTRY.md). Physics must establish compatible actual
reference states, solution/gas properties, heat, work and exchange.

## Demonstrations

Run npm test (or npx tsc -p tsconfig.sim.json followed by
node --test tests/metabolic-compartments.test.mjs). Tests use read-only
actual feed/drink/turnover observation and separately supplied hypothetical
reference fixtures. In a staged fixture, provide 2 mol aqueous sucrose,
0.75 mol consumable water plus 0.01 kg retained solvent, separate
0.01 kg absorbed solvent, 3 mol O2, and 0.125 kg untouched crystalline
food. Provisional rates: 2 million micromoles extent/hour for reactions,
1 kg/hour transport, 1024 legacy quanta/hour water supply, each selected
stage one hour. Expected trace:
- hydrolysis limited to .75 mol by water: .135117 kg each glucose/fructose,
  1.25 mol sucrose remains; reference release 11197.5 J;
- absorb glucose .135117 kg to absorbed pool;
- glucose oxidation limited to .5 mol by oxygen: .045039 kg glucose
  remains, .132027 kg CO2 and .054045 kg water produced; reference
  release 1406925 J;
- remove each product to its finite output owner, no mass deletion;
- dissolution blocked; .125 kg crystalline food remains.
Test emits GAIA_METABOLIC_PLANNING with actual planned units, limiting
factors, reference energies, zero credit, through time and exact initial/
final ng totals. Tests also exercise independent fructose reaction, zero
water/O2, saturated lumen and product/absorption pools, absent destination,
missing permission, grid-preserving water movement, malformed registry/
stock/interval, numerical bounds, JSON state restore and repeat.
These are planning demonstrations, not physically committed transformations.

## Digestive capacity and integration gates

Current digestive-food owns crystalline sucrose only and remains full
until an actual authorized transformation removes that matter. This
foundation does not free it. Once supported, an atomic dissolution must
select stable crystal and solvent samples, convert them into a validated
solution representation with separate accounted solute and solvent,
preserve remaining crystals, allocate product owners/IDs and debit/credit
energy under one revision. Only actual removal of crystal mass frees
that legacy owner capacity. Lumen, absorbed, product and output capacities
still limit the chain; moving food to another compartment is not
metabolic removal or a license to exceed a total biological capacity.
Future integrated physiology needs a combined digestive capacity/
volume policy, rather than arbitrarily expanding total capacity through
new compartments. Absorption and product removal must themselves move
matter into actual finite reservoirs; no deletion.

- Chemistry & Materials: validate dissolution/solution energetics and
  species mappings, concentration/solubility, gas identities, distinct
  glucose/fructose and solvent representation; choose compatible
  fine/general precision. Existing chemistry only provides reference
  reactions, not validated dissolution or kinetics.
- Physics: establish temperature/pressure-dependent material properties,
  solution/gas heat capacities, reference-state alignment, actual coupled
  energy/work/heat and storage conversion. No enthalpy-to-ATP shortcut.
- Inventory / World: introduce privileged revision-checked transformation
  support selecting actual stable sample IDs and exact authorized amounts,
  preserving remainders and retiring exhausted IDs only with balanced
  products. Stage all matter, energy, storage and accepted interval cursor
  together. Revalidate all permissions/capacities at commit, fail closed
  on errors; emit actual receipts only after success. In World, coordinate
  with existing feeding/drinking and turnover order and once-only elapsed
  biology. Specify phase ordering and completed tick; don't replay a
  partially committed tick. No changes to current World or policies.
- QA: independently audit actual adjacent sample/element C/H/O ledgers
  (per-material mass no longer invariant when chemistry occurs),
  reference vs actual energy, actual stored/expended J, solution water
  counted once, stable IDs, permissions and finite capacity, interval
  replay and rollback, no duplicate physiological relief. Existing
  PHYSICAL_NUTRITION_AUDIT.md is scoped to six materials and ingestion;
  don't present it as evidence of transformation or metabolic energy.

Scientific limitations: no validated human/animal nutrition, anatomy,
solute transport, enzyme kinetics, hydrolysis equilibrium, pH, oxygen
delivery, respiration, ATP/free energy, microbiome, hormones, waste
chemistry, nutrient completeness, homeostasis, healing, survival or
evaporation. No real metabolic energy or physical change is produced.
References for supported chemical identities/enthalpy and their
approximations are the merged CHEMISTRY.md Sprint 007 sources
(IUPAC/IUBMB 1994, Tewari & Goldberg 1984, Goldberg et al. 1989, NIST,
CIAAW). The present module introduces no new measured scientific constants;
rates, solvent floor, capacities and stage ordering are provisional
scenario parameters. No dependencies or existing regression edits.
