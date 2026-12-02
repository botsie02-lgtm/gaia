# Mixed carbohydrate solution thermodynamic foundations — Sprint 012

Physics research only. Three additive files, no transaction executor, inventory,
material catalog, production registry, World or biology changes. No physical
hydrolysis approval or spendable energy. Existing candidate reference and
isolated dissolution experiment remain unchanged.

## Starting point

Main 3ae391f3c7494551de85fc73e3190769274dba1e, tree
8407b875c71bbab40c009e20a10adbb32208e2db, identical to the tested
combined PR head ab40294aa3f05ee20899af0029f30e0b41fdac1c. Verified
CI 46803260947, job 143194787403, 629/629 tests, standalone TypeScript
and build passed. Post-merge main CI 46811118350 was running at the
start; final PR report will identify its verified status. No unfinished
branch dependency.

## Source review and scope

1. Snyder & Hattenburg (1963), NBS Monograph 64, DOI
https://doi.org/10.6028/NBS.MONO.64 ; original scan
https://nvlpubs.nist.gov/nistpubs/Legacy/MONO/nbsmonograph64.pdf .
Read preparation p.2 and density p.5 (eq.8, Table 3) directly from scan.
Equal dry masses of purified D-glucose and D-fructose in distilled water;
pycnometer measurements at 15/20/25/30 C; observed 4.9086–82.7439 wt%.
For the first GAIA diagnostic adopt only 25 C and 5–40 wt% (a deliberate
interior bound), ordinary-pressure experimental correlation at nominal
100 kPa, no pressure dependence. This is genuine ternary (two solutes plus
water) evidence, not an averaged binary model. Does not demonstrate
phase stability at all concentrations or temperatures. No use for
residual sucrose, unequal glucose/fructose, salts, buffers, anomer-state
transients, or other solvents. Interpret as equilibrated pure sugar
solution, not a suspension. No extrapolation to near-zero concentration.

2. Woodbury et al. (2023), DOI https://doi.org/10.1111/1750-3841.16414 ,
full text https://pmc.ncbi.nlm.nih.gov/articles/PMC10107537/ ,
sections 2.2/2.4 and Table 3. Pure-sugar solutions including equal-mass
glucose/fructose at 15/30/45/60 wt%, water activity measured in triplicate
at 25 C, weekly calibration checks. Adopt ONLY 15 and 30 wt% points
inside selected density domain: 0.9843 +/-0.0008 and 0.9585 +/-0.0005.
The reported plus/minus values are retained verbatim as reported
dispersion, not confidence/prediction intervals. No interpolation, no
solute activity coefficient or ideal finite mixture claim. Pure-water
control reported 1.0045 +/-0.0035, so do not interpret these as exact
activity standards. Other study reported densities at 15/30% of
1038.0/1107.8 kg/m3; NBS equation gives 1057.4675/1124.2764.
Discrepancies ~19.47/16.48 kg/m3 substantially exceed NBS internal fit
residual. Do not pool, adjust or claim a universal density uncertainty;
density method/composition calibration differences not resolved here.
NBS is retained as a named, conditional historical correlation only.
The starch DSC measurements are not solution heat capacity or sugar
hydrolysis enthalpy.

3. Goldberg, Tewari & Ahluwalia (1989), JBC 264:9901–9904, DOI
https://doi.org/10.1016/S0021-9258(18)81744-6 , PMID 2722882,
author-provided full text
https://www.researchgate.net/publication/275042332_Thermodynamics_of_the_hydrolysis_of_sucrose ,
Table II, p.9903 and experimental discussion. Direct hydrolysis
calorimetry used initial 27–35 mM sucrose, approx 1 g enzyme/kg
solution, 0.1 M sodium acetate pH 5.65. >99.98% conversion in
30 min in their apparatus, measured heats about 380–500 mJ,
control correction -0.68 +/-1.1 mJ. Reported means over 5–9
measurements with 95% confidence half-widths. These are actual
finite buffered reaction observations, not a pure-water state
function. See NIST WebBook https://webbook.nist.gov/cgi/cbook.cgi?ID=C57501&Mask=268
for standard reaction value. The authors considered neutral-solute
pH/ionic-strength dependence small away from ionization regions,
but this does not quantify finite sugar cross interactions or
buffer/catalyst transfer uncertainty in GAIA. Concentration is
molarity (mol/L), not molality (mol/kg solvent); no conversion without
actual solution volume and component mass. No partial inversion data,
no pure-water comparator or concentration sweep at fixed T adequate
for a finite reaction enthalpy function.

4. Temperature and Concentration Dependence of Heat Capacity of Model
Aqueous Solutions, DOI https://doi.org/10.1081/JFP-120017845 :
DSC binary sucrose, glucose, fructose (1–65% w/v sugar, 5–65 C);
Redlich–Kister excess Cp and evaporation corrections. Not a mixed
sugar Cp model; mass/volume concentration distinction matters.
Sanchez-Romero et al. (2021), DOI
https://doi.org/10.1111/1750-3841.15693 : genuine multicomponent
fruit-juice model systems with sugars, citric acid, pectin and water.
DSC with phase transitions, interactions and empirical fits, aqueous
sample ranges reported 0.363–3.24 kJ/(kg K), not a range applicable
to arbitrary liquid sugar mixtures. Full composition-specific model
coefficients/validation not independently recovered; no new Cp
implemented. Prior reviewed partial molar Cp disagreement persists:
the observed hydrolysis delta Cp +57 +/-14 J/(mol K) is a REACTION
difference, not total mixture heat capacity.

5. Catte et al. (1994), DOI https://doi.org/10.1016/0378-3812(94)80086-3 :
modified UNIQUAC binary dilution/excess enthalpy, ternary water-sucrose-
glucose activity predictions. Peres & Macedo (1996), DOI
https://doi.org/10.1016/S0378-3812(96)90013-8 : binary-fitted,
temperature-dependent parameters predict ternary and quaternary
phase equilibria; symmetric pure fused sugar reference differs from
GAIA's dilute chemical reference. Abstracts examined; full parameter
and cross-property calorimetric validation not recovered. No transfer
of fitted activity coefficients to enthalpy without thermodynamic
temperature derivatives and reference-state conversion. One measured
activity at one temperature does not determine excess enthalpy.
Kelly (1954), DOI https://doi.org/10.1002/jctb.5010040804 , ternary
water-glucose-fructose phase diagram at 30 C and hydrate transition
shift. Indicates phase cross interactions; no validated phase model
for requested 25 C compositions adopted.

## Independently supported property evidence

src/sim/physics/mixed-solution-thermodynamics.ts accepts only the merged
calorimetric-reference-candidate-v1 stamp, exact 25000 milliC and
nominal 100000 Pa. All component masses are nonnegative integer ng,
positive solvent and positive total solute, sum <=2^50 ng consistent
with existing fine transport limit. Description is conditional on
declared dissolved components, not proof of homogeneous phase stability.
Composition identities and rounded molar masses agree with the merged
candidate manifest. No use of legacy or local tags. Computes total mass,
mass fraction, moles, mole fractions and molalities. Mole fractions
are not activities. No claimed equilibrium or chemical potential.

NBS eq.8 in g/mL for q = 100*totalHexoseMass/totalMass:
rho = .9970770 + .003827780*q + .00001261903*q^2 +
      .00000004235*q^3 - .0000000001661*q^4.
Convert by 1000 to kg/m3; V=M/rho. Use Horner form. Exact integer
ratio guards 5<=q<=40, exactly equal positive hexose masses, no sucrose.
No interpolation in T. Seven Table 3 observations inside domain
(q, kg/m3): (9.6649,1035.27), (11.4917,1042.82),
(15.1604,1058.12), (18.7575,1073.58), (26.9360,1110.10),
(30.9614,1128.75), (34.8913,1147.57).
Independent literal polynomial and table tests; expected largest
absolute residual 0.0414421 kg/m3. Residual ceiling rounded up to
0.042 for these seven points, NOT a confidence bound or guarantee
between observations. Absolute model uncertainty is explicitly null.
At q=25, density 1101.25523 kg/m3. No Cp, mixed enthalpy, or
phase permission inferred. Water activity returned at EXACT
15/30 mass-percent points only, no extrapolation; solute activities
remain null. Other compositions have density/activity null where
unsupported. This is positive property evidence, not an executor.

## Measured hydrolysis versus reference network

1989 Table II means (negative reaction enthalpy J/mol):
| T K | observed | 95% half-width | reference fit | observed-fit |
|---|---:|---:|---:|---:|
| 298.15 | -15003 | 71 | -14930 | -73 |
| 304.15 | -14523 | 79 | -14588 | +65 |
| 310.15 | -14227 | 84 | -14246 | +19 |
| 316.15 | -13948 | 85 | -13904 | -44 |

inspectBufferedHydrolysisPoint exposes only these measured temperature
points and reported conditions, no rescaling to actual inventory or
unmeasured temperature. Reference fit -14930+57*(T-298.15) uses the
published regression; diagnostic rectangle sensitivity
160+14*abs(T-298.15) J/mol uses reported marginal 95% half-widths.
No covariance available: this rectangle is NOT a joint 95% interval
and cannot bound finite pure-water reaction heat. The 298.15 K actual
mean differs by -73 J/mol from the fit. The observed buffered data
do not authorize a new candidate-reference reaction value. They must
not be added to formation terms or used as a correction account.
No source assumption that buffer/catalyst enthalpy is zero.

## Finite hydrolysis projection and rigorous scientific blocker

projectFiniteHydrolysis accepts initially binary candidate aqueous
sucrose+water, with extent positive integer micromoles, all endpoints
25 C, nominal 100 kPa. Pure-binary input molality <=2 (delegate
planVersionedCandidateBinary for its known finite excess term). No
preexisting hexose feed, no automatic clipping, require sufficient
sucrose and retained positive water. Full/partial inversion produces
one proposed composition with retained sucrose, solvent and equal
new glucose/fructose. Stoichiometry exact in ng:
per micromol consume 342297 ng sucrose and 18015 ng water, produce
180156 ng each hexose. Product is not a physical sample; no duplicate
component holdings. Exact integer mass equality, reference term
-14930 microJ per micromol checked against pinned formation sums.
Sensible increment zero at common reference endpoint; no claim Cp=0.
The binary input excess H_ex,in is the existing n*(563.2*m-29.5*m^2).
No second dissolution debit: input already dissolved. At constant p,
isothermal, no non-PV work, finite heat would be
Q = xi*DeltaHr_ref + H_ex,out - H_ex,in.
The output excess is UNKNOWN even for a complete equal-mass inversion.
Return reference term, input excess and known subtotal excluding
unknown output. Do not name the subtotal heat, allocate or spend it.
finiteHydrolysisHeatJ, productMixedExcessJ and mixed Cp remain null,
executable=false. Never equate null with zero.

Identifiability: suppose a possible unknown contribution to total
relative solution enthalpy has form b*nG*nF/W, where W is kg solvent.
This vanishes on ALL single-solute binary axes, so even perfect binary
enthalpy measurements cannot identify b. Further possible terms
b_SG*nS*nG/W, b_SF*nS*nF/W and higher-order terms matter for partial
inversion; no assumption that a quadratic expansion is adequate.
Even water activity measured at one temperature cannot identify an
enthalpy derivative. This is a mathematical nonidentifiability
demonstration, not a proposed physical mixing correlation. We never
assign b. Report multiplier nG*nF/W and the coefficient magnitude
that would shift heat by the reference fit half-width (160 J/mol
times extent). This is sensitivity only, not a bound on b or heat.
For 1 mol starting sucrose + 1 kg solvent: output 981985000000 ng
water and 180156000000 ng each hexose, total 1342297000000 ng
unchanged, q~26.84294%, NBS conditional density ~1109.6513 kg/m3.
Reference -14930 J, input excess +533.7 J, known subtotal -15463.7 J;
finite heat UNKNOWN. Cross multiplier 1/0.981985=1.01834549 mol2/kg,
coefficient magnitude 157.1176 J kg/mol2 would shift by 160 J; true
coefficient unknown. No adjustment of old reference or created energy.
For 0.5 mol in same original solution, retained sucrose and solvent
are exact; product density and activity null, reference -7465 J,
whole input excess still 533.7 J (not half), product excess unknown.
For 1 mmol and 1 kg water, product concentration ~0.036 mass percent
below NBS range; no density extrapolation. The finite heat remains
unknown however dilute; narrowing concentration alone provides no
quantified bound on missing interactions.

## Numerical contract and proposed Chemistry handoff

Exact BigInt component partition and extent arithmetic, bound total
<=2^50 ng, exact signed integer microJ (safe integer checked), no
floating mass rounding or concentration tolerance. Fractions, moles,
density, volume and sensitivity use finite doubles; no arbitrary
epsilon to admit an out-of-domain composition. Reject nonfinite,
negative, fractional or overbound masses, wrong reference/temperature/
pressure, missing/extra fields, invalid extent/solvent shortage and
swallowed known enthalpy term. Deterministic O(1) pure projections,
frozen outputs; no wall clock/randomness. Not scientific precision.
No extrapolation, statistical uncertainty propagation or physical
property validation outside the named evidence domains. The 0.042
kg/m3 residual is not a universal uncertainty; the independent 2023
density discrepancy is disclosed. Full mixed excess, Cp, activities
and phase-equilibrium accuracy remain unquantified.

Future Chemistry must first provide versioned composition model and
reference identity, validated finite mixture excess enthalpy relative
to the same ideal-dilute reference (including solute cross interactions,
anomer equilibrium and solvent activity), Cp(T,composition), phase and
volume domain, and measurement uncertainties. Seek matched pure-water
calorimetry across concentration and partial/full inversion with
actual endpoint assay; separate catalyst/buffer and dilution heat,
include pure-water controls and independent property verification.
Alternatively validate a temperature-dependent multicomponent Gibbs
model with independent calorimetry and appropriate standard-state
conversion, not only phase-equilibrium fitting. Need actual authorized
sample/revision/owner identities, canonical mass partition, capacity
including solvent and all solutes once, verified reaction extent,
finite heat destination or source and feasible physical transfer,
atomic settlement and receipt. No actual hydrolysis until output
excess enthalpy is supported; neither local 6140 nor candidate
binary 5850 reference may serve as extra usable energy. Existing
reference compatibility guard continues rejecting finite-hydrolysis.
No production migration, biological consumption/ATP, generic Cp,
or reference-account reinterpretation.

Tests: reproduce NBS observations and units, exact activity points,
buffered calorimetry means and fit sensitivity, finite full/partial
mass projection, independent Hess and excess terms, explicit
unidentifiability, rejection of incompatible references and unsupported
properties, small/large numerical boundaries and deterministic copies.
Run npm test, npm run typecheck and npm run build. Diagnostic logs
GAIA_MIXED_DENSITY_FIT, GAIA_MIXED_ACTIVITY, GAIA_BUFFERED_HYDROLYSIS,
GAIA_MIXED_HYDROLYSIS_BLOCKER.
