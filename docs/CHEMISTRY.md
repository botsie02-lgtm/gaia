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
