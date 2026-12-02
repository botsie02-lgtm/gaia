# Balanced chemical reaction foundation — Specialist Sprint 001

This is a headless, deterministic **accounting planner**, not a World action,
combustion simulator, thermodynamic equilibrium solver or agent knowledge store.
It has no imports from other simulation modules. It does not consume real
inventory, supply oxygen, heat samples, ignite fuel or advance time.

## Scientific reference data

The species registry intentionally distinguishes pure carbon (graphite) from
heterogeneous wood, charcoal and ash. Gas phase identities are not yet usable
as physical material samples in GAIA's existing catalog.

| Species ID | Formula/phase | Molar mass (g/mol) | Standard formation enthalpy (kJ/mol) |
| --- | --- | ---: | ---: |
| carbon-graphite | C(s), graphite | 12.011 | 0 |
| oxygen | O2(g) | 31.998 | 0 |
| carbon-dioxide | CO2(g) | 44.009 | -393.510 |
| carbon-monoxide | CO(g) | 28.010 | -110.530 |

Sources:
- [CIAAW abridged standard atomic weights](https://ciaaw.org/abridged-atomic-weights.htm):
  C 12.011 and O 15.999. Species molar masses are derived consistently from
  those rounded values, not separately rounded molecular weights.
- [NIST Chemistry WebBook SRD 69, carbon dioxide](https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&Mask=D):
  CODATA review value (Cox, Wagman et al., 1984), -393.51 +/- 0.13 kJ/mol.
- [NIST Chemistry WebBook SRD 69, carbon monoxide](https://webbook.nist.gov/cgi/cbook.cgi?ID=C630080&Mask=57):
  CODATA review value -110.53 +/- 0.17 kJ/mol.
- [NIST-JANAF carbon reference](https://janaf.nist.gov/tables/C-002.html)
  and [oxygen reference](https://janaf.nist.gov/tables/O-029.html):
  reference temperature 298.15 K, standard pressure 0.1 MPa.
  Elements in their reference forms have zero standard formation enthalpy
  by convention.

The reference data are real-world rounded values, not exact isotope-resolved
masses or universal heating values. The simulation approximation is to use
these fixed numbers (with no uncertainty propagation), idealized pure species,
and standard formation enthalpies only. No fictitious reaction heat is authored.

## API and conservation

Import from `src/sim/chemistry/index.ts` with .js import specifiers.

- `getSpecies(id)`, `molesToMassKg(id, mol)`, `massKgToMoles(id, kg)`
  validate supported identities and quantities.
- `createReaction({id, reactants, products})` validates nonempty net equations.
  Terms contain a speciesId and a positive safe-integer coefficient; duplicate
  species and species present on both sides are rejected. Each side is
  canonicalized by stable species order and detached/frozen.
  Atom counts and mass per mole of extent in integer mg are checked exactly
  with BigInt, not a mass-loss tolerance. Enthalpy per mole extent is derived
  using integer J/mol data; unsafe integer totals are rejected.
- `planReaction(equation, available, requestedExtentMol)` revalidates the
  equation (including cached or externally provided equations), accepts one
  nonnegative mole quantity per species, and treats missing species as zero.
  Maximum extent = min(available reactant moles / coefficient).
  Actual extent = min(requested, maximum), conservatively rounded down
  if a quotient would overconsume. Limiting reactants identify equal minimum
  floating-point ratios even when the requested extent is lower.
- Consumed and produced moles = respective coefficient times actual extent.
  Remaining records retain all supplied species including unreacted fuel,
  unused oxygen and previously present products. New products are separate
  from remaining stocks; both must be retained in a future commit. Zero rows
  are bookkeeping only, not physical samples. Every quantity includes kg.
  All returned structures, including the equation, are frozen and detached.
- The planner checks mass and elemental conservation both across the reacted
  portions and the whole feed/output ledger, and checks the formation
  enthalpy ledger. Input ordering does not alter results.
  It does not claim that arbitrary balanced equations are physically possible.

## Thermochemical convention

At 298.15 K (25 C) and standard pressure 100 kPa, signed chemical enthalpy
change per mole extent is sum(products coefficient * formation enthalpy)
minus sum(reactants coefficient * formation enthalpy). The result reports
chemicalEnthalpyChangeJ = extent * that value; referenceEnergyReleaseJ =
max(0, -change), referenceEnergyRequiredJ = max(0, change).
These last two fields are mutually exclusive views of the same change,
not independent energy sources. Positive required energy is a demand, not
evidence the energy exists. A future transaction must obtain/debit it from
an authorized reservoir or refuse the reaction.

Formation enthalpy is not sensible thermal energy. The thermal module's
current arbitrary absolute-zero reference (constant c_p) is different.
At standard conditions and constant pressure with only pressure-volume
work, the reaction enthalpy is the heat exchanged with the surroundings
for an isothermal reaction. This planner neither sets a temperature nor
credits any reservoir; the release is only a reference-state budget.
Do not add it to every product or both chemical and thermal balances.
At other temperatures use consistent phase-specific sensible enthalpy
increments relative to 298.15 K and account for heat losses, phase changes
and work. For constant-volume modeling, use internal energy and a consistent
pressure-volume correction; do not assume enthalpy equals internal energy.

## Demonstration

C(s, graphite) + O2(g) -> CO2(g).
One mol extent consumes 0.012011 kg carbon and 0.031998 kg oxygen,
produces 0.044009 kg carbon dioxide, and changes reference chemical
enthalpy by -393510 J. No matter disappears and no oxygen is generated.
For two mol carbon and 0.75 mol oxygen with requested extent 2 mol,
actual extent is 0.75 mol, 1.25 mol carbon remains, oxygen is exhausted,
0.75 mol CO2 is produced and reference release is 295132.5 J.
This is incomplete conversion of available fuel, not a prediction of
incomplete combustion products. CO is a separately referenced species;
the planner does not choose whether CO or CO2 forms.

## Numerical limitations

Coefficients and per-extent integer totals must fit safe integer limits;
atom and mass equality are checked with exact BigInt arithmetic.
Extent and quantities use IEEE-754 doubles. Nonfinite/negative quantities,
positive subnormal quantities, underflow to zero, overflowing totals and
sums that entirely lose a positive contribution are rejected. Consumption
must be available without topping up by tolerance; subtraction in both
moles and derived mass must resolve the requested movement within 1e-9
relative to the movement. Conservation compares positive totals to 32
machine epsilons relative to their scale (no fixed absolute mass allowance).
This is a conservative finite-range model, not arbitrary precision:
very disparate amounts may need smaller isolated batches or higher
precision. Repeated plans accumulate ordinary floating-point roundoff.
The original sprint supported C and O and four pure species; Sprint 007 extends this registry below. Isotope variation,
mass-energy equivalence, charged species and mixtures are not modeled.

## Proposed transactional integration (future, not this PR)

1. Chemistry & Materials and Physics: add explicit catalog identities for
   graphite, O2, CO2 and CO. Gas density needs pressure/temperature or an
   equation of state, and heat capacities need phase-specific validated data
   with explicit approximation ranges. Do not alias charcoal to graphite or
   silently use liquid/solid properties for gas. Align thermal and chemical
   reference states before any energy exchange.
2. World Systems / Physics: introduce explicit finite oxygen-containing
   reservoirs and transport/mixing; make product gas storage and movement
   authoritative. There is no implicit atmosphere in this implementation.
3. Inventory: introduce revision-checked atomic transformation operations
   that select authorized stable sample IDs, reserve and consume exact
   positive masses, preserve remainders, retire fully consumed IDs and
   allocate new product IDs at explicit owners. Translate via species/mass
   adapters and recheck actual staged kg/moles/element balance. Stage
   chemical, sensible, external energy and process state together;
   validate nonnegative energy and rollback on any failure. Emit receipts
   and events only after commit, with replay protection. Do not use the
   existing per-material-conserving physics bridge as a chemistry shortcut.
4. Engineering & Technology: define actual contact, oxygen transport,
   ignition and kinetic/energy conditions; choose requested extent from
   physical rules, not automatic maximum extent. Add product heat,
   pressure/work and environmental loss models. A balanced equation and
   negative standard enthalpy do not establish spontaneity, ignition,
   rate, flame propagation or complete combustion.
5. Biology: extend the registry for H/N and validated water, nutrients and
   other metabolites when needed; use the same conservation and reservoir
   rules, not free biological energy.
6. Knowledge remains authoritative engine data. Agents may discover
   chemical properties only through future perception, experiments,
   learning and communication; no predefined agent knowledge is exposed.

Wood contains cellulose, hemicellulose, lignin, extractives, variable
moisture and minerals. Charcoal also has variable fixed carbon, volatiles
and ash. Wood combustion requires measured or explicitly calibrated
elemental composition, moisture and mineral fractions, formation
enthalpies or consistently defined heating values (water phase matters),
pyrolysis/char formation, oxygen/air supply and transport, CO/CO2,
water vapour, residual char/ash and other relevant products. Fuel-bound
oxygen must be counted. No universal wood equation or calorific value
is implied by this pure-graphite demonstration.


## Specialist Sprint 007 — carbohydrate reference chemistry

### Scope and phases

The registry now includes hydrogen and phase-specific carbohydrate/water
species. The original carbon reactions and planner are unchanged: the
same loops check every element, now C, O and H, and derive enthalpy from
the registry. The original carbon atom records now include explicit H:0.
The new constants are exported from the chemistry index. No physical
inventory, biology, consumption, QA, material catalog or World code is
modified.

| ID | Formula/state | Molar mass (g/mol) | Standard formation enthalpy (kJ/mol) |
| --- | --- | ---: | ---: |
| sucrose-solid | C12H22O11(s), crystalline | 342.297 | -2222.900 |
| sucrose-aqueous | C12H22O11(aq) | 342.297 | -2220.840 |
| glucose-aqueous | D-C6H12O6(aq), glucose | 180.156 | -1262.190 |
| fructose-aqueous | D-C6H12O6(aq), fructose | 180.156 | -1259.410 |
| water-liquid | H2O(l) | 18.015 | -285.830 |

Use the existing atomic masses C=12.011 and O=15.999 g/mol and add
H=1.008 g/mol from the same [CIAAW abridged table](https://www.ciaaw.org/abridged-atomic-weights.htm).
Molar masses are calculated from integer mg/mol: sucrose 342297,
water 18015, glucose/fructose 180156. The 342.30 g/mol rounded food
profile reference agrees at its stated precision. Glucose and fructose
are chemically distinct isomers; equal formula and molar mass do not
make their identities or thermochemistry interchangeable.

Aqueous denotes dissolved neutral solute (chemical reference state),
not a separate pure liquid material or a physical inventory phase.
Aqueous quantities count solute moles/mass only; solvent water must be
accounted separately. Water is pure liquid in the reference equation,
oxygen and carbon dioxide are gaseous; dissolved O2/CO2, water vapour,
ice and solid glucose/fructose are not supported identities. No phase
is inferred from temperature. The model neither verifies solubility
nor infers sufficient solvent from the stoichiometric water amount.

### Scientific reference data and derivations

All reference enthalpies are chemical standard formation enthalpies
at 298.15 K (25 C), 100 kPa, not pH-transformed biochemical values.
Pure condensed phases and gas standard states retain the original
convention; aqueous solutes use the hypothetical ideal 1 M solution
with infinitely dilute properties, solvent activity unity and ionic
strength zero. References:

- [IUPAC/IUBMB Recommendations for nomenclature and tables in biochemical thermodynamics (1994), section 4.1, Table I](https://iubmb.qmul.ac.uk/thermod/th41.html):
  chemical standard formation enthalpy of aqueous glucose -1262.19
  kJ/mol and liquid water -285.83 kJ/mol. Use Table I, not transformed
  Table II. [NIST WebBook, water](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=2)
  independently gives liquid water -285.830 +/- 0.040 kJ/mol (CODATA).
- [Tewari & Goldberg (1984), Thermodynamics of the conversion of aqueous glucose to fructose](https://www.nist.gov/publications/thermodynamics-conversion-aqueous-glucose-fructose-0),
  also summarized in [NIST's evaluated enzyme-reaction review](https://srd.nist.gov/jpcrdreprint/1.555970.pdf),
  gives standard reaction enthalpy +2.78 kJ/mol for aqueous glucose to
  aqueous fructose at 298.15 K. Hess's law gives fructose(aq) formation
  enthalpy -1262.190 + 2.780 = -1259.410 kJ/mol.
- [Goldberg, Tewari & Ahluwalia (1989), Thermodynamics of the hydrolysis of sucrose, J Biol Chem 264:9901–9904](https://pubmed.ncbi.nlm.nih.gov/2722882/)
  reports standard aqueous hydrolysis enthalpy -14.93 +/- 0.16 kJ/mol
  at 298.15 K (calorimetric measurements at 298–316 K in acetate buffer
  pH 5.65). Derive sucrose(aq) formation enthalpy as
  Hf(glucose aq) + Hf(fructose aq) - Hf(water l) - Hr(hydrolysis)
  = -2220.840 kJ/mol. This is a Hess-law derivation using rounded
  cross-source reference values, not an independent measurement of
  sucrose formation or a fitted biological energy yield.
- [NIST WebBook, sucrose condensed-phase thermochemistry](https://webbook.nist.gov/cgi/cbook.cgi?ID=C57501&Mask=2)
  reports solid combustion -5643.4 +/- 1.8 kJ/mol (Ponomarev &
  Migarskaya, 1960, reanalysis Cox & Pilcher, 1970) and corresponding
  solid formation -2222.9 kJ/mol (NIST simple calculation, no Washburn
  corrections). This is retained as a distinct solid reference, not
  used for aqueous hydrolysis. These heterogeneous source evaluations
  do not independently validate the implied solid-to-aqueous enthalpy
  difference. No dissolution rule is supplied; dissolution energetic
  accounting for physical integration is unsupported until a consistent
  evaluated dissolution/solution model is established.

The model uses integer J/mol to avoid coefficient-rounding errors.
Trailing digits express accounting precision, not measurement accuracy.
No uncertainty propagation, temperature/pressure corrections, ionic
activity model, pH correction, concentration-dependent heat, enzyme
kinetics, ATP pathway or Gibbs-energy/spontaneity calculation is provided.
The generic balanced planner can calculate formal reference differences
for known identities; this does not certify physical realizability of
arbitrary equations, including solid-to-aqueous conversion.

### Separate reactions and accounting examples

`SUCROSE_HYDROLYSIS`:
C12H22O11(aq) + H2O(l) -> D-glucose(aq) + D-fructose(aq).
One mole extent: 0.342297 kg sucrose plus 0.018015 kg water -> two
0.180156 kg solutes. Total 0.360312 kg, delta H = -14930 J.

`GLUCOSE_OXIDATION`:
D-glucose(aq) + 6 O2(g) -> 6 CO2(g) + 6 H2O(l).
One mole extent: 0.180156 + 0.191988 = 0.372144 kg input;
0.264054 + 0.108090 = 0.372144 kg output. Delta H = -2813850 J.

`FRUCTOSE_OXIDATION`: same coefficients and elemental formula, but
fructose(aq) as the actual reactant. Delta H = -2816630 J/mol extent.
The gas/liquid endpoint oxidation reactions are standard reference
net reactions, not cellular respiration or a statement that gas exists
inside a body.

The deterministic test trace begins with 2 mol aqueous sucrose, 0.75 mol
liquid water and 3 mol oxygen. Request 2 mol hydrolysis, then 1 mol
glucose oxidation. Hydrolysis is water limited to 0.75 mol extent,
oxidation oxygen limited to 0.5 mol extent. Retain both remaining and
produced arrays and aggregate by identity only for the next *hypothetical*
stage. Final amounts: 1.25 mol sucrose(aq), 0.25 mol glucose(aq), 0.75
mol fructose(aq), zero O2, 3 mol CO2 and 3 mol H2O(l).
Hydrolysis releases a reference 11197.5 J, oxidation 1406925 J,
total 1418122.5 J. No heat, ATP, work, physiological change or receipt
is produced. Test prints GAIA_CARBOHYDRATE_CHEMISTRY with actual
consumed/produced quantities, whole-ledger residuals and final stocks.
No matter/energy is added between stages.

One mol aqueous sucrose fully hydrolyzed then both hexoses oxidized
with explicit 12 mol O2 yields a sum of -5645410 J. The net equation
sucrose(aq) + 12 O2(g) -> 12 CO2(g) + 11 H2O(l) gives the same
reference enthalpy by Hess's law. A staged fixture supplied 1 mol
initial water and therefore ends with 12 mol water total; net production
is 11 mol. The staged ledger is not an independent measurement of
reaction enthalpy; it checks numerical and reference-state consistency.

### Nutrition boundary and future integration contract

PHYSICAL_NUTRITION.md describes crystalline sucrose food profile
sucrose-crystal-v1, gross combustion metadata 16490000 J/kg and
reference food energy 16000000 J/kg. These are different descriptions
of the same ingested mass, not separate usable reservoirs. Hydrolysis
and net oxidation plans do not import that profile, grant its metadata,
credit ATP, calculate actual metabolic work, change temperature or
modify hunger. Never sum metadata with reference reaction release.
The existing thermal bookkeeping (constant cp relative to absolute
zero) is not the chemical standard enthalpy reference. Actual biological
energy availability requires a coupled reaction/transport/work/heat and
storage model, not a conversion coefficient inferred from enthalpy.

Future work (separate authorization):
1. Map only authorized pure crystalline sucrose and liquid water catalog
   samples to matching chemical identities. Do not map solid sucrose
   straight to sucrose(aq); establish an explicit validated dissolution
   and solvent/solution representation. Add distinct glucose/fructose
   solute identities, oxygen/CO2 gas identities and appropriate
   solution/phase, density, cp, temperature and pressure properties.
   Gases cannot use liquid properties; aqueous solute mass is not the
   mass of its solution. No new material IDs are added in this PR.
2. Explicitly allocate digestive water and oxygen sources, transport
   and product destinations; distinguish body water, solvent, absorbed
   nutrient and waste/gas owners and actual capacity/access restrictions.
   Track all solvent and solute mass once. No implied atmosphere, no
   unbounded oxygen, no deletion of CO2 or produced water.
3. Add one privileged revision-checked atomic transformation operation
   to PhysicalInventory: recompute plan from actual authorized stable
   sample IDs, exact available quantities, actual material/phase and
   required energy. Consume exact masses; preserve remainders, retire
   exhausted IDs, allocate positive product records with explicit
   owners and temperatures, check C/H/O and kg across actual staged
   samples. Reject unsupported chemistry or phase changes, stale
   revisions, insufficient reactants/energy/capacity and unresolved
   numeric movements. Stage energy/work, physiology and process cursors
   with the single authoritative inventory; rollback on any failure,
   publish receipts/events exactly once only after commit. Existing
   split/transfer/combine cannot create new material identities.
4. Resolve the existing 1/1024 kg consumption grid explicitly:
   stoichiometric masses generally do not fall on that grid. Do not
   round individual reactants/products to fit or bypass body capacity.
   Establish compatible finer/general mass accounting, then test
   paired snapshots, stable identity, deterministic replay and actual
   adjacent-boundary audits. Coordinate with Biology, Physics, World
   Systems and QA before allowing live execution.
5. Retain separate digestion, absorption and oxidation actions and
   physiological authority. Define justified reaction extent/rates,
   energy reference alignment, heat/work/loss/storage budgets and
   exactly-once energy debits/credits. No nutrition-metadata credit on
   top of chemistry. No plan may grant recovery or manipulate hunger.

### Numerical and compatibility notes

The existing planner remains unchanged. Integer atom and molar mass
balance includes H; runtime checks compare reacted and full ledgers
within 32 machine epsilons relative to scale. Consumed mass/moles must
resolve within 1e-9 of requested movement. Positive subnormals, lost
positive sums, overflow and unrepresentable subtraction are rejected.
Zero extent remains a no-op. As before, extreme scales may reject
otherwise mathematically valid plans, and repeated floating-point
plans accumulate roundoff. This is not a solution equilibrium or
concentration solver. The existing exact catalog assertion in
tests/chemistry.test.mjs is extended for new IDs and H:0 only; all
original carbon regressions remain. New tests independently audit
C/H/O totals, mass and formation enthalpy from literal reference
fixtures, not solely planner-reported totals.


## Specialist Sprint 008 — privileged atomic reference oxidation

This sprint adds one explicitly enabled physical transformation, not generic
material replacement. The existing pure planner, carbon demonstration and
aqueous carbohydrate equations remain unchanged. No World or physiology
code executes chemistry. See [PHYSICAL_INVENTORY.md](PHYSICAL_INVENTORY.md)
for the ordinary transaction contract.

### Physical species and reference properties

| Material ID | Species ID | Phase | Density (kg/m3) | cp (J/kg K) |
| --- | --- | --- | ---: | ---: |
| graphite | carbon-graphite | solid | 2260 | 710 |
| oxygen | oxygen | gas | 1.291 | 918 |
| carbon-dioxide | carbon-dioxide | gas | 1.775 | 844 |

Graphite means ideal pure crystal, not heterogeneous wood or charcoal.
Density is the rounded crystal density (not porous bulk density), see
[AIST graphite crystal structure](https://unit.aist.go.jp/mmri/ja/organization/db-nomura/common/struc-coord/C%28Graphite%29-c.html)
and [SA Geological Survey](https://energymining.sa.gov.au/industry/geological-survey/mesa-journal/previous-feature-articles/graphite_-_south_australian_potential).
[NIST graphite condensed-phase data](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7782425&Mask=2&Units=CAL)
lists DeSorbo and Tyler (1953) cp 2.038 cal/mol K at 298.15 K;
convert with 4.184 J/cal and 0.012011 kg/mol and round.
[NIST oxygen](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7782447&Mask=1)
and [NIST carbon dioxide](https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&Mask=1)
Shomate coefficients (Chase 1998) give approximately 29.38 and 37.13
J/mol K at 298.15 K, divided by 0.031998 and 0.044009 kg/mol.
Gas densities are calculated with the ideal gas approximation
rho = p*M/(R*T), R = 8.314462618 J/mol K, at 100000 Pa, 298.15 K.
All three entries are marked approximation: constant rounded cp and
density around the reference state, not a general equation of state.
The catalog still accepts fixed-phase temperatures without checking
phase stability. The transformation itself requires exactly 25 C.
Pressure, gas purity, contact and constant-pressure/isothermal boundary
are declared by the privileged controller, not inferred or simulated.

### Authorization, lifecycle and API

Bootstrap one inventory with optional ReferenceChemistryConfig as its
second initialize argument. It specifies distinct dedicated
chemistry:<token> graphite, oxygen and product owner IDs, a fourth
distinct chemistry:<token> heat account ID, referencePressurePa exactly
100000, and finite positive capacityJ. The account starts at zero.
Owner tokens are nonempty ASCII letters/digits/underscore/hyphen.
Registration asserts these are authorized reference compartments; it does
not prove external owner existence, physical accessibility, pressure,
purity, or caller identity. No biological owner namespace is accepted.
Only trusted controllers may initialize, restore or call the inventory;
this is not hostile-code isolation or agent knowledge.

Example (imports from inventory/index.js and chemistry/index.js):

```ts
const config = {
  graphiteOwnerId: 'chemistry:graphite',
  oxygenOwnerId: 'chemistry:oxygen',
  productOwnerId: 'chemistry:products',
  heatAccountId: 'chemistry:reference-heat',
  referencePressurePa: 100000 as const,
  capacityJ: 500000,
};
const inventory = PhysicalInventory.initialize([
  { ownerId: config.graphiteOwnerId, materialId: 'graphite',
    phase: 'solid', temperatureC: 25, massKg: .024022 },
  { ownerId: config.oxygenOwnerId, materialId: 'oxygen',
    phase: 'gas', temperatureC: 25, massKg: .031998 },
], config);
const receipt = inventory.transformCarbon({
  kind: 'carbon-oxidation', expectedRevision: inventory.revision,
  graphiteSampleId: 1, oxygenSampleId: 2,
  graphiteOwnerId: config.graphiteOwnerId,
  oxygenOwnerId: config.oxygenOwnerId,
  productOwnerId: config.productOwnerId,
  heatAccountId: config.heatAccountId, requestedExtentMol: 2,
});
```

One explicit sample per reactant, one fixed reaction, one product.
The dedicated method rejects absent authorization, stale revision,
wrong owners/materials/phases, identical/unknown/retired IDs, nonreference
temperature, invalid or unrepresentable quantities, exhausted IDs,
insufficient heat-account capacity or unresolved energy/mass movement.
It plans from actual masses converted with existing chemical molar
masses and requests a positive extent capped by finite available
reactants. There is no auto-supply or silent conversion of other fuels.
Caller-supplied product or energy fields have no authority. The general
transact union remains transfer/split/combine/heat only.

Use the planner's consumed/produced amounts as a candidate, independently
reconstruct representable input differences in kg, and verify C/H/O
and total mass across reacted portions and entire touched sample
boundary. Positive H is impossible in the three mapped pure materials.
Reject rather than top up a short mass even by an ulp. No biology mass
grid or rounding to whole quanta. Reconstruct reference heat from actual
product mass / 0.044009 kg/mol * 393510 J/mol and compare with the plan.
Stage new immutable remainder records with original IDs, retire exhausted
inputs, validate positive new CO2 sample with monotonic ID. Use the same
private owner-index publication primitive as ordinary transactions.
Construct receipt and next account before publication; recheck revision.
Publish touched samples, owner indexes, ID cursor, account and incremented
revision synchronously, once, without external calls. A failed validation
or allocation leaves all unchanged. Unrelated records retain identity.
Receipt lists actual consumed/remainder masses, source owners and stable
IDs, retired/created IDs, product, plan and next account; retain it for
lineage. No permanent tombstones or unbounded receipt history.

The version-1 inventory snapshot has an optional referenceChemistry
field containing frozen configuration and receivedJ. Disabled snapshots
retain exactly the previous shape. Restore validates field bounds, owner
namespaces and that revision zero cannot have nonzero credit; reconstruct
owner index from samples and continue deterministically. Restore is a
trusted lifecycle operation, not authentication or history proof.
Do not strip the field or restore an enabled save in older software.
The account has no reset, debit, transfer, arbitrary credit or spend API.
Only successful oxidation increases receivedJ. Ordinary transactions
do not touch it. Persist account with samples/revision/cursor together.
The controller must not concurrently expose the same inventory to
untrusted mutations or multiple authorities.

### Explicit reference-state energy boundary

At 298.15 K, 100 kPa standard states, the existing reference reaction
C(graphite) + O2(g) -> CO2(g) has signed delta H = -393510 J/mol.
At constant pressure and temperature with only pressure-volume work,
heat leaving the modeled reaction equals -delta H. The configured finite
reference heat account is the explicit destination for that heat.
It is an accounting sink for the assumed isothermal boundary, not a
physical temperature reservoir, energy store available for work, or
a claim that isothermal reaction kinetics/ignition can occur at 25 C.
Reject when credit cannot fit the finite account or be represented.
No endothermic reaction is executable; there is no general debit path.

Use formation enthalpy at the reference plus sensible increments
relative to 298.15 K, not the current thermal module's arbitrary
absolute-zero baseline. Every transformed portion and product is at
25 C; reference sensible increments are zero. Thus the reference
formation enthalpy decrease and heat-account increase cancel.
The existing sensibleEnergyJ uses mass * cp * absolute temperature,
so changing species at the same temperature changes that quantity
because cp and mass per species change. Report this legacy sensible
diagnostic difference, not an extra debit or credit. To reconcile
references subtract each species' mass*cp*298.15 from its legacy
sensible number before combining with formation enthalpy. Do not add
the reference heat credit to sensibleEnergyJ directly or count the
baseline difference as additional heat. The new foundation does not
prove conservation of a general closed physical energy system, actual
pressure/volume, or thermal coupling; Physics' future energy authority
must address these. There is no physical energy injection or temperature
change, no grant of ATP/work/hunger relief.

### Independent verification and integration boundary

The oxygen-limited fixture has 0.024022 kg graphite (2 mol) and
0.031998 kg oxygen (1 mol) plus unrelated wood. Request 2 mol extent;
1 mol proceeds. Retain 0.012011 kg graphite at ID 1, retire oxygen ID 2,
preserve wood ID 3, create 0.044009 kg CO2 at ID 4 and credit 393510 J.
Revision advances once. Tests print GAIA_ATOMIC_OXIDATION from actual
before/after snapshots and independently reconstruct kg, C/H/O atom moles,
formation enthalpy and account. Tests also cover graphite limitation,
both-input retirement, exact-capacity credit, stale revision, owner and
phase/identity failures, allocator exhaustion, ordinary transfer, immutable
receipts, restore and continuation, numerical limits, and disabled shape.

Double precision with conservative 32 epsilon relative checks for
actual mass/element/enthalpy balance, no absolute mass floor; movement
resolution 1e-9 relative plus strict conservation of actual amounts.
Positive subnormal quantities, nonfinite results, lost movement, credit
overflow or an unresolved increment reject. Rounding may reject a
mathematically valid reaction at extreme scales. This is not arbitrary
precision or a global inventory sum guarantee. No multi-sample reaction
selection or batching; staging O(1) per transformation apart from
existing index operations.

The six-material nutrition audit keeps its original cp pins, phases,
owner roles, receipt/mass checks and report shape. Its catalog membership
guard acknowledges exactly the three new identities, still rejects actual
samples outside its original six-material set and enabled reference
chemistry boundaries. The legacy five-material audit still rejects
unsupported actual samples. No chemistry conservation claim from these
audits; the new tests independently inspect physical reaction boundaries.
Material regression expectations are extended only for new IDs/phases and
graphite fuel potential. Coordinate with QA before integrating reaction
audits into World.

Future carbohydrate execution: retain separate dissolution, hydrolysis,
absorption and oxidation. A physical sucrose crystal is not sucrose(aq).
Need validated solvent/solute representation and dissolution enthalpy,
concentration/phase properties, actual water and oxygen compartments,
CO2 and water destinations, authorized sample selection and biological
capacity/revision/sequence integration. Do not alias solid or pure liquid
to aqueous species, invent gas supplies or round stoichiometric masses to
1/1024 kg. Couple the future general Physics energy ledger (reference
alignment, heat/work/pressure and transport), extend QA acceptance and
resolve grid compatibility before enabling any actual digestion. No
World, metabolic authority, kinetics or automatic reactions in this PR.


## Specialist Sprint 009 — coupled reference oxidation and physical water heating

This is an opt-in privileged constant-pressure endpoint transaction, not
an automatic combustion or thermal-contact solver. It reuses the original
graphite oxidation matter stage and the merged Physics
[chemical/thermal energy planner](CHEMICAL_THERMAL_ENERGY.md).
No catalog, Physics, biology, World or audit algorithms are changed.
The legacy transformCarbon path remains reference-only with the same
receipt and existing disabled/reference-only snapshot shape.

### Authorization and request

At trusted bootstrap, add thermalOwnerId to the existing
ReferenceChemistryConfig. It must be a fifth distinct dedicated
chemistry:<token> owner, separate from reactant/product/account owners.
Absence disables coupling; there is no mid-lifecycle registration setter.
The optional field persists inside referenceChemistry in snapshot v1;
restore revalidates it. Old snapshots do not gain a field automatically.
Do not strip the field on restoration. As before, this is trusted
configuration/structural restore, not authentication or proof of access.

```ts
const config = {
  graphiteOwnerId: 'chemistry:graphite',
  oxygenOwnerId: 'chemistry:oxygen',
  productOwnerId: 'chemistry:products',
  heatAccountId: 'chemistry:reference-heat',
  thermalOwnerId: 'chemistry:water',
  referencePressurePa: 100000 as const,
  capacityJ: 2000000,
};
const inventory = PhysicalInventory.initialize([
  { ownerId: config.graphiteOwnerId, materialId: 'graphite',
    massKg: .024022, phase: 'solid', temperatureC: 25 },
  { ownerId: config.oxygenOwnerId, materialId: 'oxygen',
    massKg: .031998, phase: 'gas', temperatureC: 25 },
  { ownerId: config.thermalOwnerId, materialId: 'water',
    massKg: 10, phase: 'liquid', temperatureC: 25 },
], config);
const receipt = inventory.transformCarbonCoupled({
  kind: 'coupled-carbon-oxidation', expectedRevision: inventory.revision,
  graphiteSampleId: 1, oxygenSampleId: 2,
  graphiteOwnerId: config.graphiteOwnerId,
  oxygenOwnerId: config.oxygenOwnerId,
  productOwnerId: config.productOwnerId,
  heatAccountId: config.heatAccountId, requestedExtentMol: 2,
  thermalParticipants: [{sampleId: 3, ownerId: config.thermalOwnerId,
    finalTemperatureC: 30}],
  allowReferenceHeat: true,
});
```

The privileged controller declares reference pressure, actual physical
access, purity, thermal coupling, isolation from reacting mass, and
feasibility of the conditional endpoint. It must arrange a reaction and
heat transport capable of the requested temperature changes; the planner
does not establish them. No arbitrary work conversion, implicit oxygen,
unrestricted temperature setter or direct energy injection is provided.

One graphite sample and one oxygen sample, each at exactly 25 C,
produce CO2 at 25 C. One to sixteen distinct actual liquid-water samples
in the registered water owner act as nonreacting thermal ballast. They
must be disjoint from reactants; their IDs, owners, phase, material and
mass remain unchanged. Both initial and final water temperatures must be
within Physics' 20–30 C supported range, and every final temperature
must be strictly warmer. No cooling as an extra source, no mixing,
phase changes or biological owner. These bounds are numerical model
support limits, not physical stability or reaction feasibility claims.
Requests supply only IDs, owners, revision, requested extent, endpoints,
and explicit boolean residual heat permission. Unknown fields, aliases,
missing samples, duplicate IDs and unsupported phases/temperatures reject.
The controller must not expose raw inventory capabilities to agents.

### Single energy budget and atomic publication

The original matter stage computes extent from actual stable reactant
holdings, clips only to finite reactants, checks actual representable kg
movements and independent C/H/O conservation, then hands the candidate
to the coupling adapter. No preliminary physical commit or heat credit.
The adapter computes a candidate heat allocation from actual unchanged
water masses and requested endpoint temperatures using catalog cp.
The entire candidate is validated by Physics planEnergyBudget, which
replans the reaction using actual available moles and the selected extent,
at constant pressure, 100 kPa, consumed and product temperature 25 C.
Each water participant uses a canonical sample:<id> identity, and no
reacting sample appears as a thermal participant. The planner returns
the validated actual temperature endpoints and account successor.

For the supported reference reaction, chemical delta H is negative;
reaction sensible increments are zero. Unchanged water gains
sum(m*cp*(T_final-T_initial)). The remaining release is a candidate
negative heat flow (out of modeled system) to the existing receive-only
reference account, using the actual prior balance and finite capacity.
If no remainder, supply no account to Physics. If positive remainder
and allowReferenceHeat is false, reject. If any heat allocation exceeds
the available release, reject; if the permitted reference sink cannot
fit its residual, reject. Do not lower requested water endpoints or
silently discard leftover heat. No sink withdrawal, no reuse of prior
reference credits, no mechanical work/storage/PV account. Exact
candidate residual sign/capacity checks are conservative; numerical
closure and realized account flows must satisfy the Physics budget.

Shared private inventory staging constructs actual remaining/retired
reactants and new positive CO2 record, stages each updated water record
from the Physics endpoint, and independently rechecks those records:
actual reacted kg and C/O mole counts, whole reacting kg, unchanged
water identity/mass (hence unchanged water C/H/O), product formation
enthalpy and actual water sensible delta, actual account difference.
Verify release = water gain + received reference heat within 64 machine
epsilons of release; each actual water and account delta is checked
against its budget on movement scale. Reject nonfinite, subnormal or
lost positive terms, numerically unresolved mass/heat or account
changes, and exhausted allocation/revision. The existing matter
stage retains its 32-epsilon mass/atom checks. No mass grid rounding.
Finite precision can reject extreme or ill-conditioned valid
mathematical cases; no exact-real arithmetic or global inventory
conservation claim. Participants are canonicalized by numeric ID;
Physics independently sorts its opaque identity strings. At most 16
water samples, bounded staging, no owner scans. All allocations and
receipt construction occur before publication. Recheck revision, then
publish samples, owner indexes, cursor, reference account and revision
once, synchronously; no user callbacks or failure-capable validation
after publication begins. Failed requests do not update any of these.
No crash-safe durable transaction claim.

The immutable coupled receipt extends the reference-only receipt with
energyBudget (full Physics terms), thermalMovements (actual immutable
before/after records), waterHeatingJ, actualWaterHeatingJ and
referenceEnergyResidualJ. Legacy sensibleEnergyJ diagnostic includes
the touched reacting and water samples; because the old baseline is
absolute zero, the diagnostic is NOT the common reference energy
ledger or a second gain. Use the Physics convention and rebase each
species. PV work and internal-energy change remain null (no volume
model), not zero. Constant-pressure boundary enthalpy is the supported
accounting, not a closed-volume/internal-energy claim.

### Actual test fixture and limitations

One mol extent consumes .012011 kg graphite and .031998 kg oxygen,
produces .044009 kg CO2, leaves .012011 kg graphite from the initial
2 mol, and warms 10 kg water 25 -> 30 C at unchanged identity.
Reference release 393510 J; actual water gain 209100 J; permitted
reference heat sink receives 184410 J. No prior heat credit is spent.
A second fixture warms 393510/20910 kg water by 5 K and uses all the
release, with no external account flow. Tests print
GAIA_COUPLED_OXIDATION from actual adjacent snapshots, independent
literal kg/atom/reference-energy ledger, receipt and actual water
records. Tests also check multiple distinct participants and canonical
ordering, exact sink capacity, no permission, oversubscribed budgets,
no debit from an existing credit, stale requests, unsupported owners,
material, phase, temperature, duplicate/overlapping IDs, numerical
limits, allocator exhaustion, restore/replay and legacy thermal contact.
Run npm test and npm run build. No auditor boundary is expanded; the
existing six-material observer continues to reject enabled chemistry.

This is an endpoint demonstration under controller-declared feasible
constant-pressure and isothermal reacting boundary, not a proof of
ignition, reaction rate, entropy production, heat transfer direction
at a particular interface, or the availability of a mechanism that
can heat water above the reacting reference endpoint. Actual combustion
may occur at other temperatures and heat must be transported through
a validated physical process; the code does not solve that path.
The finite reference account is a receive-only bookkeeping destination,
not a physical temperature reservoir or spendable energy. Neither
reference enthalpy nor the real water heating implies ATP, metabolic
work or a biological energy grant.

Future solution chemistry: preserve disjoint actual material/thermal
participant identities and common budget. First establish validated
dissolution and separate solute/solvent mass/phase/enthalpy, appropriate
solution cp and finite compartments, then permit authorized hydrolysis,
transport/absorption and oxidation separately. Recompute actual
reactant/thermal holdings and capacities, including gases and water
products, stage matter/heat/energy/cursors together, and commit only
after independent conservation checks. See
DIGESTIVE_METABOLIC_COMPARTMENTS.md; biological grid and capacity,
reaction kinetics, work/storage/free-energy and compartment authority
remain separate unresolved integration requirements. No nutrient
metadata double counting or implicit solvent/oxygen, no ATP efficiency
assumption, no arbitrary replacement or temperature API.


## Specialist Sprint 010 — isolated physical sucrose dissolution

See [ATOMIC_SUCROSE_DISSOLUTION.md](ATOMIC_SUCROSE_DISSOLUTION.md) for the
versioned composite record, isolated atomic inventory executor, actual
finite warm-water heat source and independent conservation tests. The
local direct dilute calorimetric reference (+6140 J/mol) remains
incompatible with the global formation ledger (+2060 J/mol). The
executor deliberately quarantines its entire inventory from global
chemistry and all legacy projections; it does not enable dissolution
in the existing coupled reaction path or any hydrolysis/metabolism.
No reference reconciliation, solution-aware global energy planner or
biological integration is implied.
