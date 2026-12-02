# Consistent solution thermochemistry — Sprint 010

Independent Physics candidate/reference budget, not a production property
migration, solution representation, reaction executor or metabolic authority.
Import src/sim/physics/solution-thermochemistry.ts. No other module changed.

## Evidence and discrepancy

The current chemistry registry uses -2222900 J/mol solid sucrose (NIST WebBook
simple formation calculation from one combustion measurement, no Washburn
corrections) and -2220840 J/mol aqueous sucrose (Hess derivation from aqueous
glucose, fructose, water and direct hydrolysis). Difference +2060 J/mol.
This is not the measured heat of dissolution. Sources:

- NIST WebBook sucrose, https://webbook.nist.gov/cgi/cbook.cgi?ID=C57501&Mask=2 :
  Ponomarev & Migarskaya (1960), reanalysis Cox & Pilcher (1970),
  combustion -5643.4 +/-1.8 kJ/mol; another reanalyzed measurement
  (Huffman & Ellis 1935) -5637.4 +/-1.7 kJ/mol. These are distinct
  combustion results, not a unique evaluated solid formation value.
- Goldberg, Tewari & Ahluwalia (1989), JBC 264 9901–9904,
  https://pubmed.ncbi.nlm.nih.gov/2722882/ , full text at
  https://www.researchgate.net/publication/275042332_Thermodynamics_of_the_hydrolysis_of_sucrose .
  At 298.15 K, hydrolysis -14.93 +/-0.16 kJ/mol and delta Cp +57 +/-14
  J/(mol K), fit 95% confidence limits; measured in 0.1 M sodium
  acetate pH 5.65 at 298–316 K. Their separate combustion/solution/
  formation cycle gave -16.04 +/-1.5 kJ/mol, consistent with direct
  hydrolysis within reported uncertainty. They cited Jasra & Ahluwalia
  (1982) dissolution +5.76 and Higbie & Stegeman +6.1 kJ/mol; other
  earlier data +4.9/+5.0. Original 1982 paper closed; value corroborated
  by 1989 and 2004 papers. Buffer data are adopted as reported chemical
  reference estimates, not direct finite pure-water digestive heat.
- Terekhova et al. (2004), Thermochimica Acta 412 121–124,
  https://doi.org/10.1016/j.tca.2003.09.005 , Table 1: +5.85 +/-0.03
  kJ/mol in pure water at 298.15 K, about 0.0025 mol/kg, dried samples
  and repeat measurements. Authors treat these dilute observations as
  infinite-dilution approximation. This is our candidate anchor, not
  a fitted adjustment of the registry or certified exact limit.
- Ramos et al. (2005), Int J Pharm 299 73–83,
  https://doi.org/10.1016/j.ijpharm.2005.04.027 , Table 2: 20 mg in 15 mL
  water, corrected +6.14 +/-0.08 kJ/mol (sample SD, n=5), raw +6.08
  +/-0.09. Approximate molality 0.0039 mol/kg. Difference from legacy
  +4080 J/mol. Difference from the 2004 result +290 J/mol, much larger
  than the few J/mol finite-concentration correction at these dilutions.
  Do not pool uncertainty estimates of different types or claim the
  discrepancy is entirely concentration, sample purity, or calibration.
- IUPAC/IUBMB 1994 Table I, https://iubmb.qmul.ac.uk/thermod/th41.html ,
  glucose(aq) -1262.19 kJ/mol, water -285.83. Tewari & Goldberg
  (1984), https://www.nist.gov/publications/thermodynamics-conversion-aqueous-glucose-fructose-0 ,
  glucose -> fructose +2.78 kJ/mol. Goldberg & Tewari 1989 evaluated
  network, JPCRD 18, 809–880, https://www.nist.gov/system/files/documents/srd/jpcrd365.pdf ,
  Table 15 pp.873–874 and section 2: glucose -1262.194, fructose
  -1259.382 kJ/mol (fructose row drops minus signs in scanned table;
  use existing rounded glucose plus measured isomerization rather than
  transcribing that error). The review explicitly warns its network
  fit SDs are not independent property uncertainties. No covariance
  model available here; do not calculate spurious combined error bars.

## Candidate common reference (not production)

298.15 K, 100 kPa, pure crystalline solid and pure liquid water standards,
hypothetical ideal aqueous solute at unit molality with infinite-dilution
properties; equilibrated D-glucose/fructose anomer mixtures, no transformed
pH/Mg biochemical quantities. For neutral solutes the ideal-dilute enthalpy
is the limiting partial molar enthalpy; concentration convention for
activity/Gibbs must be explicitly migrated (legacy docs use unit molarity).
Do not infer Gibbs energy, equilibrium conversion or work from this network.

Keep existing rounded glucose and water anchors, derive fructose using
isomerization, aqueous sucrose using hydrolysis, and crystalline sucrose
using the 2004 measured dilute proxy. Integer J/mol bookkeeping:

| Species | Production | Candidate | Basis |
|---|---:|---:|---|
| glucose(aq) | -1262190 | -1262190 | rounded IUPAC |
| fructose(aq) | -1259410 | -1259410 | glucose +2780 |
| water(l) | -285830 | -285830 | CODATA |
| sucrose(aq) | -2220840 | -2220840 | glucose + fructose - water +14930 |
| sucrose(cr) | -2222900 | -2226690 | aqueous -5850 |

Candidate predicts crystalline combustion to gaseous CO2 and liquid water
-5639560 J/mol using existing carbon dioxide and water reference. Production
predicts -5643350 J/mol (WebBook experimental -5643400); candidate is between
the two reanalyzed combustion results above. This comparison is a check, not
an independent proof of a uniquely correct formation value. We preserve the
direct reference hydrolysis and select a measured dilute dissolution proxy
rather than fit to combustion or author a +4080 J/mol offset. Residual
legacy-vs-candidate dissolution +3790 J/mol; Sprint 009's +6140 local
budget remains unchanged and cannot be combined with this version. If
anchoring +6140 instead, the implied crystalline formation would be
-2226980 and net reference hydrolysis -8790 J/mol; these are sensitivity
calculations only, not a second selectable runtime reference.

Hess cycle at candidate reference: crystal -> aqueous +5850; aqueous +
water -> glucose + fructose -14930; net crystal + water -> glucose +
fructose -9080 J/mol. Production formal cycle +2060 -14930 = -12870.
This resolves internal consistency of a provisional calorimetric network,
not the scientific measurement discrepancy or physical integration.

## Binary finite concentration enthalpy

IUPAC 1974 Recommended Reference Materials, PAC 40, 391–454, VI/5 pp.
435–436, https://old.iupac.org/publications/pac/1974/pdf/4003x0391.pdf ,
cites Gucker, Pickard & Planck (1939) JACS 61,459, relative apparent
molal enthalpy at 25 C phi_L = 563.2*m -29.50*m^2 J/mol, m<=2.2
mol/kg water. IUPAC 2001 Standards in isothermal microcalorimetry,
https://publications.iupac.org/pac/2001/pdf/7310x1625.pdf ,
eqs. 9–11, supports the distinction between dilution and dissolution:
the difference in apparent molal enthalpy is the heat of dilution;
their stated 1% range is for specified dilution experiments, not a
precision guarantee for the entire candidate budget. At m=0.0025
the 1974 excess is about 1.408 J/mol: the selected 5850 proxy neglects
this small contribution (within reported 30 J/mol spread). We do not
pretend the resulting candidate is exact or extrapolate to saturation.

planBinaryDissolutionReferenceBudget selects positive pure crystal and pure
water masses (all selected material dissolves), final T exactly 25 C,
pressure 100 kPa, 0<m<=2.0 mol/kg, initial separate feed temperatures
20–30 C. This narrower upper bound is below the literature correlation
and saturation. H_excess = n*phi_L(m); H_ref = n*5850;
Hs_in = m_crystal*cp_crystal*(T_crystal-25)+m_water*cp_water*(T_water-25),
using existing catalog Cp 1240/4182 J/(kg K). Hs_out=0 at reference,
not an invented zero Cp. Required heat into system = H_ref + H_excess
- Hs_in, constant pressure, no non-PV work. No account transfer,
authorization, rate, internal energy, final nonreference temperature or
pressure-volume claim. Reject unsupported rather than clamp. At m=1,
n=1 mol, 342297000000 ng crystal and 1e12 ng water: +5850 reference,
+533.7 excess, +6383.7 J total at reference. Finite correction cannot be
used as an arbitrary registry migration offset. At m=.001, n=.001,
reference 5.85 J + .0005631705 J excess. Pure feed temperatures 20/24 C
give initial sensible -4184.1222414 J and required heat ~4189.973 J.

## Mixed-sugar hydrolysis: explicitly unsupported finite energy

A general solution endpoint would require
H(Tref,composition)=sum(n_i Hf_i^ref)+H_excess(composition,Tref),
then integral of total solution Cp(T,composition) dT. Need sucrose,
glucose and fructose self/cross interactions (including residual sucrose),
solvent activity, composition-dependent partial molar enthalpies, equilibrium
anomer state, solution heat capacity, density/partial molar volume, and
temperature/pressure/phase domain. Water consumed by hydrolysis leaves
the solvent component, not the total sample. Cannot reuse binary sucrose
Cp/density, sum solid Cp, assume ideal finite mixture, or apply binary
sucrose dilution polynomial to hexoses.

The 1989 evaluated carbohydrate review gives binary partial molar and
excess-property data and solution volume data; binary data alone do not
determine cross interactions. Its Cp values for aqueous glucose and
fructose are 336.3 and 369 J/(mol K). The later 1989 sucrose hydrolysis
paper discusses a measured sucrose partial molar Cp ~633 J/(mol K),
and a cycle using these older hexose values gives ~-3 J/(mol K) for
hydrolysis, inconsistent with the directly measured +57 +/-14. Their
alternative derived fructose estimates 429 +/-16 and 412 +/-32 expose
the uncertainty. A measured reaction delta Cp is not the total Cp of
a finite mixed solution. See also Temperature and Concentration
Dependence of Heat Capacity of Model Aqueous Solutions,
https://doi.org/10.1081/JFP-120017845 , binary Cp measurements.
No jointly validated mixed-sugar Cp/density/enthalpy domain established
here. No invented additive rule, even at low concentration.

planDissolutionHydrolysisReferenceChain accepts only standard-reference-only
mode and positive safe integer extent micromoles, finite available crystal
and selected solvent ng, exactly 25 C/100 kPa. One selected crystal
aliquot dissolves and is completely hydrolyzed; untouched crystal retained.
Require positive retained solvent and final total solute molality <=.01
mol/kg as conservative illustrative reference fixture, NOT proof of
negligible mixed excess. No partial hydrolysis/mixed residual sucrose,
concentrated chain, existing solution mixing, nonreference endpoints,
finite heat budget or adiabatic temperature. Output intermediate binary
excess is known separately, final mixed excess and finite chain/hydrolysis
heat explicitly null (not zero). All endpoints at Tref so modeled
sensible reference increments exactly zero without needing mixed Cp.
For 1000 micromoles with 1 kg water, crystal 342297000 ng dissolves,
18015000 ng water consumed, 180156000 ng each hexose produced,
999981985000 ng solvent retained; total mass 1000342297000 ng.
Reference changes +5850000 and -14930000 microJ, net -9080000 microJ.
No actual heat source/sink, reaction, physical feasibility, ATP or metabolism.
Independent tests verify formation sums and mass; no production authority.

## Numerical boundary and migration

Exact safe integer ng/micromoles, BigInt products, exact rational molality
guards; exact integer microJ reference changes for chain. All reported
integer values safe, sum bounded (~9007 kg); binary energy and properties
normal finite doubles, reject swallowed terms, no arbitrary energy
tolerance or scientific uncertainty claim. Constant-size deterministic
calculations, frozen detached outputs. No kg rounding or hidden inventory.

Before migration Chemistry must review the candidate source selection,
prefer a jointly evaluated formation network with uncertainty and source
provenance, reconcile measured dissolution, combustion and hydrolysis,
version reference IDs in receipts and saves; never silently reinterpret
old ledger balances. Re-evaluate solid sucrose combustion/food metadata
(not additive energy stores), all reaction derivations, audit fixtures
and dependent tests. Aqueous hydrolysis and oxidation values unchanged
in this candidate; existing graphite execution/thermal model unchanged.
Migrate Sprint 009 local +6140 reference explicitly or retain distinct
diagnostic version; do not combine it with candidate. Extend the energy
planner to accept validated composite solution enthalpy state with one
reference ID and explicit finite excess/sensible components. No duplicate
pure-water thermal term or dissolution heat debit. Missing mixed data
must block execution, even if reference arithmetic closes. Need atomic
matter, solvent, temperature and finite authorized account changes at
revision-checked actual sample boundaries; no correction accounts or
silent conversion of old snapshots. Coordinate with Chemistry/Materials,
Biology and QA. No dependency on an unfinished representation branch.

Run npm test, npm run build (includes TypeScript). Independent tests
reconstruct literal Hess values, mass, finite binary and sensible budget,
deterministic small exact boundaries and production rejection. Diagnostics
GAIA_SOLUTION_REFERENCE_COMPARISON, GAIA_SOLUTION_BINARY_EXCESS,
GAIA_SOLUTION_BINARY_SENSIBLE, GAIA_SOLUTION_REFERENCE_CHAIN.
