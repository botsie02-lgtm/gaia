# Binary solution and dissolution planning — Sprint 009

Independent pure module src/sim/physics/solution.ts. No actual inventory,
World, reaction executor, catalog or physiology changes. This is a selected
aliquot planning boundary, not an authorized transformation or kinetic model.

## Scientific reference and domain

Pure monoclinic crystalline sucrose and pure liquid water, binary solution,
100 kPa nominal pressure (ordinary-pressure data used without pressure
correction), 20–30 C inclusive. Temperature input uses integer milli-Celsius.
No impurity, mixed sugars, salts, gas, ice, evaporation, precipitation, pressure
correction, hydrolysis, solvent activity or digestive physiology. Solute mass
is never the mass of its solution; sucrose-aqueous is a chemical identity, not
a pure liquid material phase.

ICUMSA SPS-2 (1998), official pure sucrose solubility standard:
https://www.icumsa.org/methods/icumsa-specification-and-standard-sps-2-1998/
The full official numeric table is not freely accessible. We use the published
pure-sugar column of Table I of Exploring the dynamic growth of sugar crystals
(2023), https://doi.org/10.1063/5.0153275. Data at 20,25,30 C:
203.8,211.3,219.4 g sucrose per 100 g water, respectively. Only these values
are adopted, not the impure-sugar model or the paper's Brix nomenclature.
Interpolate the ratio linearly in this narrow range, no extrapolation.
Saturation is an approximate equilibrium ceiling, not a dissolution rate.

Mass representation: safe nonnegative integer nanograms (1 ng = 1e-12 kg),
consistent with Biology's planning units, not a change to live inventory.
With solvent W, available crystal S, requested aliquot R, and saturation
ratio r(T) in kg/kg water, D=min(S,R,floor(W*r(T))). Rational BigInt
interpolation and integer floor avoid rounding over the modeled limit.
Retain S-D at its initial temperature; for D>0, all selected solvent W is
in the solution exactly once, total solution mass W+D. No remaining free
water for that selected aliquot. D=0 returns no solution, no movement or
temperature change. Never claim partial conversion of an existing solution.
Choose only a desired finite solvent aliquot; no unlimited water. Crystal
shortage and saturation/solvent limits are reported independently.
Aqueous mass fraction x=D/(W+D), ratio D/W, molality = n/W_kg, where
n=D_kg/0.342297 kg/mol (existing chemical molar mass). Pure binary mass
percent equals degrees Brix by composition; not a refractometer model.

## Solution-specific physical properties

Castro, Marciniuk Junior et al. (2019), Sucrose crystallization: modeling and
evaluation of production responses to typical process fluctuations,
Appendix A.4 and A.8:
https://www.scielo.br/j/bjce/a/9qxZwH3XyQGdrCZzQQC9tVc/?format=html
Adapt pure-solution Cp (purity 100%, T=25 C, B=100*x) as
Cp = 4182 - (29.7-4.61-0.075*25)*B J/(kg K).
Replace the published 4186.8 intercept with GAIA water Cp 4182, a deliberate
4.8 J/(kg K) shift to match the pure-water sensible reference. Freeze Cp at
25 C over 20–30 C so Hs=M*Cp*(T-25) is exactly its modeled integral.
The density estimate retains A.8:
rho=(1000+B*(200+B)/54)*(1-0.036*(T-20)/(160-T)) kg/m3.
Volume=M/rho. At dilute limit this correlation does not exactly match the
catalog water density; no continuity or measured volume-change claim.
No generic aqueous material Cp, no weighted solid-crystal/water Cp as
solution Cp. The literature correlations are engineering approximations,
not validated to measurement precision over our entire narrow range.
They support property estimates up to modeled saturation; heat of mixing
at concentrated conditions is a separate missing property. No suspension
density or use of these values for glucose/fructose or actual digestive fluid.

## Dissolution enthalpy: separate local reference

Ramos et al. (2005), A comparison of chemical reference materials for
solution calorimeters, Int J Pharm 299, 73–83,
https://doi.org/10.1016/j.ijpharm.2005.04.027 :
20 mg sucrose into 15 mL water at nominal 298 K, endothermic
6.14 +/- 0.08 kJ/mol (experimental SD). Gao and Rytting (1997),
https://www.sciencedirect.com/science/article/pii/S0378517397048953 :
crystalline sucrose in water at 25 C, 1474.08 +/- 37.78 cal/mol
(~6.168 +/- 0.158 kJ/mol). We adopt rounded +6140 J/mol as a local
near-298.15 K dilute approximation only when D/W <= 0.001 (0.1% of
solvent mass), slightly more conservative than the Ramos 20 mg/15 mL
fixture. It is not a certified infinite-dilution enthalpy, nor a validated
concentration-dependent mixing curve. Neglect variation within this
dilute domain; no uncertainty propagation. For concentrated solutions,
mass-only plan explicitly has null energy; energy-budget request rejects.

Existing registry solid -2222900 and aqueous -2220840 J/mol imply +2060
J/mol, NOT the measured +6140. This difference of 4080 J/mol is not a
source or sink and must not be patched by an invented correction account.
The direct local reference is incompatible with an unreconciled global
chemical formation ledger. It cannot authorize a subsequent hydrolysis
or oxidation chain: Chemistry and Physics must reconcile consistent
formation data and finite-concentration mixing/solution corrections first.
Gross and dietary nutritional metadata are not additional stores.

At constant pressure, no non-PV work, chosen final temperature:
H_ref = n*6140 (dilute only).
Hs_in = D_kg*cp_crystal*(T_crystal-25) + W_kg*cp_water*(T_water-25).
Hs_out = (D+W)_kg*cp_solution*(T_final-25).
Required net heat into system Q = H_ref + Hs_out - Hs_in.
Negative Q means a destination is required. Untouched crystals cancel
and are excluded; water is not separately added to the output sensible
term. No absolute-zero offset, no adiabatic or kinetic prediction, no
internal energy/PV inference, no energy credit. A conditional heat budget
does not verify source capacity, direction, pressure work or physical
execution. It is deliberately incompatible with planEnergyBudget's
existing formation terms until a common solution-aware reference is adopted.

## API and verification

planSucroseDissolution({mode:'mass-only'|'energy-budget',pressurePa:100000,
  crystal:{materialId:'sucrose',phase:'solid',massNg,temperatureMilliC},
  solvent:{materialId:'water',phase:'liquid',massNg,temperatureMilliC},
  requestedDissolvedNg,finalTemperatureMilliC})
returns frozen selected mass plan, solution descriptor or null, remaining
crystal/free water, exact mass audit, limits, energy status and optional
local heat budget. executable is always false. describeSucroseSolution
validates a positive binary composition against saturation and returns
properties only; no formation enthalpy. saturationSucroseNg computes
floor capacity. All mass totals and reported saturation limits must fit
safe integer ng (~9007 kg); overflow rejects even if actual request is
smaller. Mass partition exact; properties and energy use finite normal
IEEE-754 doubles, reject overflow, underflow or swallowed nonzero summands.
Not measurement precision. No kg-to-ng rounding API; future actual sample
conversion must explicitly verify representability. Constant-size O(1)
planning, no randomness, wall time, or mutation.

Example: 3 kg sucrose + 1 kg water at 25 C -> 2.113 kg dissolved,
0.887 kg undissolved, 3.113 kg solution; mass fraction 2.113/3.113.
At 20 C 2.038 kg dissolves; at 30 C 2.194 kg. Energy unsupported.
1 g crystal + 1 kg water at 25 C -> 1.001 kg dilute solution, reference
heat input 0.001/0.342297*6140 J (~17.94 J). No credit or transfer.
Tests independently reconstruct mass with BigInt and numerical properties
and energy with literal coefficients; deterministic small integer oracle,
invalid phases/temperature, saturation, finite limits and local reference
discrepancy. Run npm test and npm run build. Logs GAIA_SOLUTION_SATURATION,
GAIA_SOLUTION_DILUTE, GAIA_SOLUTION_SENSIBLE.

## Future integration contract (not implemented)

One authoritative composite solution record (or rigorously linked
component records with one shared temperature), containing explicit
solvent and solute mass and stable container/owner identity. Total mass,
concentration, capacity and density derived, not independent stocks.
Never represent both composite mass and component masses as inventory
holdings. Aqueous species moles refer only to solute; no separate pure-liquid
sucrose sample. Register solution-aware thermal properties, capacities,
and phase/temperature validation before thermal participation. No
generic material catalog substitution. Existing solution additions,
dilution and precipitation require their own validated models.

Chemistry must reconcile reference formation enthalpies and solution mixing
corrections, implement privileged atomic dissolution only from actual
authorized disjoint sample IDs and exact allocated masses at a current
revision, validate actual adjacent boundaries, product capacity and
temperature, finite heat sources/destinations, and energy conservation.
Stage consumption, retained crystal, composite solution, temperatures,
account debits/credits and sequence together; rollback on failure and
publish one receipt only after commit. Never count water as both free
solvent and solution mass; do not debit reference heat and the same
heat again through a thermal contact. No automatic reaction or World use.

Biology must align digestive-solvent/lumen ownership, finite capacities
(count both components once), minimum retained solvent, grid migration,
rate and permissions, consumption authority and water turnover.
Hydrolysis consumes actual solution water and alters solute composition;
this binary model is invalid for the resulting mixed sugars. Absorption,
transport, metabolism and physiology require separate validated models.
No change to existing digestive stage availability or hunger/ATP credits.
