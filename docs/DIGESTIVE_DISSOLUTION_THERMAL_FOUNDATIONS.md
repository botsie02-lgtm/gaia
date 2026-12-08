# Digestive dissolution thermal foundations — Physics Sprint 013

Status: isolated research diagnostics and proposed contract only. No physical execution. Base 948d446fda8cb271f51b28f18931a7dc77c195ea.
PR #72 and #76 independently confirmed merged; their heads respectively
b83b1af83c9a4f971f5df75cd8582df2a37c0bcf and
a664f056a311da175de2167dfac7d29ae6758fba.
Read AGENTS.md and the project brief, architecture, roadmap, consistent
solution thermochemistry, reference migration, mixed solution foundations,
candidate physical dissolution and digestive reaction foundations.
Combined CI 47739063109 job 146365805276 logs: 679/679, no failures,
skips or cancellations, standalone typecheck and production build passed.
Predecessor CI 46812260242 job 143225155899 logs: 640/640, same gates passed.
Required post-merge main CI 47743831253 job 146380973433 initially ran
npm test; independently rechecked completed success BEFORE source implementation.
Actual job log: 679/679, zero failure/skip/cancel, standalone typecheck and
Vite build passed (565 ms Vite build). Source and test additions only after
this gate. No changes to existing modules, registry, or World.

## Evidence and reference compatibility

- Wadso & Goldberg (2001), Pure Appl Chem 73:1625–1639,
  https://old.iupac.org/publications/pac/2001/pdf/7310x1625.pdf ,
  section 4.1.2, equations 9–11. Temperature-dependent dilution (not
  crystal dissolution): dH = A(T)(m2-m1)-B(T)(m2^2-m1^2), J/mol sucrose;
  A=-834.95+4.719*T; B=-389.12+2.7362*T-0.004469*T^2; T kelvin.
  Authors estimate about +/-1% for T 293–313 K, initial molality
  0.1–2, final molality 0.01–0.2 mol/kg water. Only dilution within
  these domains gets that stated accuracy; neither infinite-dilution
  extrapolation nor crystalline dissolution inherits it.
  Calculated for 1 -> 0.1 mol/kg at 293.15, 298.15, 303.15 K:
  -464.926890886, -485.698673401, -506.691671416 J/mol.
  The implied polynomial A*m-B*m^2 at m=1 and 298.15 K is
  542.606525152 J/mol, versus 533.7 in the merged candidate (IUPAC
  1974). Difference 8.906525152 J/mol is a model discrepancy, not
  a credit or correction. A candidate-compatible prospective
  extension of relative apparent enthalpy would use the 1974
  anchor plus the temperature difference of the 2001 polynomial at
  fixed m, but only after independently validating the dilute limit,
  domain and joint Cp consistency. Do not add this temperature
  difference to a bulk Cp integral which already includes it.
- Gucker & Ayres (1937), JACS 59:447–452,
  https://doi.org/10.1021/ja01282a006 . Measured solution specific heat
  at 20/25 C and fitted apparent molal Cp against molality. Text of
  historical scan gives 145.87+1.950*m-0.1182*m^2 at 20 C and
  151.20+1.325*m-0.0704*m^2 at 25 C, in temperature-specific
  historical calories/(mol K). Scan screenshot inaccessible; require
  visual transcription verification and calorie conversion before use.
  No extrapolation to 30 or 37 C. Total solution Cp is water mass
  times pure water Cp plus solute moles times apparent molar Cp,
  not the sum of dry crystal and pure solvent heat capacities.
- Gucker, Pickard & Planck (1939), JACS 61:459–470,
  https://doi.org/10.1021/ja01871a068 : dilution at 20/30 C and
  derived Cp at 25 C; original full tables not independently recovered.
  The 2001 IUPAC correlation above is reviewed evidence, not a substitute
  for independent raw calorimetric validation.
- Darros-Barbosa, Balaban & Teixeira (2003),
  https://doi.org/10.1081/JFP-120017845 , DSC binary solution Cp at
  5–65 C, sugar concentrations 1–65% w/v, evaporation correction.
  Eq.12/Table 1 polynomial uses mass per solution volume, not mass
  fraction or molality. Do not integrate at fixed volume concentration
  for a fixed mass sample whose density changes with T. Table and
  unit verification plus a consistent density correlation needed before
  implementing this fit. No mixed-sugar use.
- Starzak & Mathlouthi (2006), https://www.sciencedirect.com/science/article/pii/S0308814605004590 :
  temperature-dependent Margules model, fitted to several thermodynamic
  properties; discussion of apparent Cp uncertainty near dilute limit,
  equations 29–34. Binary Gibbs/enthalpy reference conventions require
  careful conversion. No transfer of fused-sugar or symmetric excess
  enthalpy into the candidate ideal-dilute convention without derivation.
- Putnam & Boerio-Goates (1993), J Chem Thermodyn 25:607–613,
  https://webbook.nist.gov/cgi/cbook.cgi?ID=C57501&Mask=2 :
  crystalline Cp measured 5–342 K, NIST reports 424.30 J/(mol K)
  at 298.15 K. Existing catalog 1240 J/(kg K) times 0.342297 kg/mol
  gives 424.44828 J/(mol K). Close agreement at one point does not
  prove a temperature-independent Cp. No new crystal Cp registry.
- Castro et al. (2019), https://www.scielo.br/j/bjce/a/9qxZwH3XyQGdrCZzQQC9tVc/?format=html ,
  A.4 and A.8: process-model specific heat and density correlations.
  Existing describeSucroseSolution freezes A.4 at 25 C and replaces
  4186.8 with catalog water Cp 4182. A.8 uses actual temperature.
  A.4 at 100% purity: cp=4186.8-25.09*b+0.075*b*T_C J/(kg K),
  b=100*soluteMass/totalMass. Candidate-compatible diagnostic
  extension anchored to existing catalog would use cp=4182-25.09*b+
  0.075*b*T_C. This is a proposed approximation, NOT an independently
  validated new property model or change to existing describe function.
  Full source validity and comparison to independent calorimetry
  remain necessary. Preserve a distinct property model ID.
- ICUMSA SPS-2 (1998) https://www.icumsa.org/methods/icumsa-specification-and-standard-sps-2-1998/
  covers pure monoclinic macrocrystalline sucrose in pure water at normal
  pressure. Existing solution.ts rounded saturation values from
  https://doi.org/10.1063/5.0153275 Table I: 2.038, 2.113, 2.194 kg
  sucrose/kg water at 20,25,30 C; exact rational interpolation in code.
  Candidate energy cap 2 mol/kg (=0.684594 kg/kg) is much narrower;
  no extrapolation to saturation or mixed fluid. Minimum solvent per
  selected crystal at cap is 1.460719784 kg/kg. Density is diagnostic,
  not an energy term; no work or pressure correction inferred.
- Existing dilute reference +5850 J/mol from Terekhova et al. (2004),
  doi:10.1016/j.tca.2003.09.005, remains unchanged. Other reported
  anchors +5760 and +6140 indicate source disagreement, not a statistical
  interval. Candidate hydrolysis -14930 J/mol is reference-only, no
  mixed finite heat, ATP, absorption or usable energy. No conflation
  of dissolution heat with chemical energy or metabolic availability.

## Proposed endpoint contract

Retain candidate reference ID, 100 kPa, exact 25 C physical endpoint
for initial integration. At first only pure selected crystalline sucrose
and whole pure water from the same registered individual, distinct
actual donor, no pre-existing solution, no mixed sugars, no clipping.
For 25 C feeds and product, use merged stamped candidate budget
Q = n*(5850+563.2*m-29.50*m^2), n moles, m mol/kg water.
Require exact safe integer ng, total <=2^50 ng, m<=2 by rational
comparison, and saturation bound. All physical inputs remain actual
records until atomic commit. No independent thermal matter ledger.

For a future non-reference endpoint, constant pressure and no non-PV
work: Q = Qref + integral_25^Tf Cp_solution(T,composition)dT
  - integral_25^Tc Cp_crystal(T,selectedMass)dT
  - integral_25^Tw Cp_water(T,selectedMass)dT.
Pure feed integrals use only validated/versioned catalog conventions.
Cp_solution is total heat capacity J/K for one composite. Use a single
integral, not both full Cp and a second finite excess temperature
correction. An independent isothermal derivative check must satisfy
dQ/dT=Cp_solution-Cp_crystal-Cp_water at fixed mass and pressure.
A new model must preserve the existing 25 C reference budget exactly.
No arbitrary delta Cp or universal body temperature. Proposed research
window 20–30 C and m<=2 (not approved physical endpoints); narrower
data domain may be needed. Pressure work, phase changes, heat losses,
buffer and enzymes remain unsupported.

A.4 sensitivity only: at 1 mol crystal plus 1 kg water, b=25.50083923,
anchored total Cp at 25 C=4818.8435685 J/K, slope 2.5672275 J/K^2.
Catalog separate feeds total Cp=4606.44828 J/K, difference
212.3952885 J/K. Analytically integrating this proposed linear Cp with
constant pure feed capacities would give isothermal Q at 20/25/30 C
5353.81390125 / 6383.7 / 7477.76678625 J. Not measured dissolution
enthalpies; not approved for execution. Independent density estimate
1105.01469 kg/m^3 at 25 C from existing A.8. Do not assert uncertainty
from precision of numbers. Validate against original Cp tables and
temperature-dependent dilution before permitting new endpoint. The
2001 excess derivative at 1 mol/kg and 25 C is 4.6476647 J/(mol K),
not total dissolution delta Cp. Any inconsistency between derivative
and bulk calorimetry must be reported, not corrected with invented energy.

## Finite donor example and numerical settlement

Biology fixture: selected 0.03125 kg actual crystal from retained
food and 0.125 kg whole solvent, both 25 C. n=0.09129498651755638 mol,
m=0.730359892140451, Q=570.1922085278011 J from existing candidate.
Separate hypothetical 0.125 kg pure water at 30 C, Cp=4182 J/kg K:
C=522.75 J/K, final donor=28.90924493825385 C. Minimum water mass
for 5 K cooling=0.027268876543653807 kg (ideal endpoint floor only;
equality does not prove finite-time transfer). At 25 C no positive
donor heat above endpoint; reject. Insufficient finite heat rejects,
never supply residual from dietary or global energy account.
A donor at 30 C must retain actual mass, identity, owner and phase.
No claim such donor exists in GAIA biology. Solvent itself cannot also
be counted as donor. No authorization of potable/body water without
Biology and Architecture specifying a route, reserves and coupling.

Future fixed-composition exchange: for two positive constant capacities
C1,C2 and known temperatures T1>=T2, equilibrium exchange is
Qmax=(T1-T2)/(1/C1+1/C2). This follows conservation and equality of
temperatures; it is a bound, not rate. With positive variable Cp,
solve equality of total enthalpy on [T2,T1] using monotonic bracketing
and a bounded iteration count. Never accept an unbracketed root,
zero/negative capacity or nonrepresentable temperature change.
Rate requires independently supported geometry, conductance and contact
duration; no default h, area, conductivity or internal perfusion.
For dissolution the chemical/reference/excess terms must enter the
joint endpoint budget, not a separate equilibrium mixing shortcut.
No claim of path, entropy production or rate from endpoint arithmetic.

Compute actual donor loss from staged before/after temperature records.
Independently reconstruct selected input enthalpy and actual output
components, reference/excess/sensible terms. Require representable
changes and compare residual against movement-scale roundoff (existing
candidate experiment uses 64 machine epsilons, not uncertainty).
Reject swallowed energy, overflows, invalid fields, wrong reference,
out-of-domain T/composition, source alias, wrong owner or stale
revision. No tolerance widening, clipping, balance adjustment, rounding
to hide failures. At very small movements or huge reservoirs, reject
numerically unresolved loss. Preserve exact ng and lineage; no implicit
energy correction. Source/sink and composite changes publish atomically
with inventory indexes, revision, allocation and authorized cursor.

## Handoff to Chemistry, Biology, Architecture and QA

Chemistry: define compatible actual registered composite sample and
one atomic transaction with selected crystal, whole solvent, distinct
donor and explicit reference/property model IDs. No quarantined
inventory copy or legacy retagging. Preserve actual remaining crystal.
Re-evaluate all embedded water caps, mass capacity and physical
enthalpy representation; avoid counting sensible water twice.
Biology: approve real owner and donor route, physiological bounds,
reserves and interval policy. No assumed 37 C physiology, no automatic
access to body-water or absorbed-nutrients holdings, no duplicate
nutrition relief. A favorable screen remains executable:false.
Architecture: approve physical domain and reference migration boundary
before a biological executor. World integration explicitly excluded.
QA: compare actual adjacent snapshots, independent C/H/O, exact
component partitions, source temperature/energy, IDs and revisions.
Validate rollback, replay, ordering, restoration, and numerical limits.
This is a written coordination proposal; no assertion of specialist
approval or direct communication.

## Implemented diagnostics and remaining tests

1. inspectBinaryDilution implements independent literal IUPAC dilution
   values at 20/25/30 C and domain/direction rejection; integer milliK
   and millionths of mol/kg. No concentration, heat of crystal dissolution,
   reference migration, or reverse-direction model inferred.
2. Positive 25 C endpoint and independently reconstructed heat; fixture
   above; exact m=2 boundary and one-ng excess, phase, reference,
   pressure, pure feed and numerical resolution guards.
3. planDigestiveThermalEndpoint verifies declared distinct stable IDs,
   positive donor heat, sufficient capacity, finite movement, exact mass,
   candidate reference and 25 C endpoint. Only uses inherited catalog
   capacities (pinned 4182/1240) and describeSucroseSolution at 25 C.
   No actual owner, registration, contact, revision or reserve verification;
   those are later authoritative integration tests, not planner features.
   Nonreference temperature budget, finite hydrolysis, conductance and
   authorized heat explicitly null; usable metabolic energy zero.
4. Independent analytic Cp integral and derivative checks if approved;
   never infer mixture Cp or finite hydrolysis.
5. Deterministic frozen detached pure outputs, exact mass guards,
   unsupported/null states, zero usable energy. No World or production
   registry changes. Run npm test, npm run typecheck, npm run build;
   inspect actual push/PR job logs and report exact head, actual counts
   and diagnostics. Six new tests in tests/digestive-dissolution-thermal.test.mjs.
   Expected total 685; actual CI reported separately. Local checkout was
   blocked by DNS resolution of github.com; GitHub Actions is the full-suite
   execution environment. All numerical examples are calculations,
   not measured calorimetry or actual physical transactions.
