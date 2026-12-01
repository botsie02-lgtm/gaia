# Chemical and sensible energy accounting — Sprint 008

Independent pure planner in src/sim/physics/energy-accounting.ts. No World,
inventory, biological, material catalog or chemistry edits. No actual reaction
execution, heat transfer, energy credits, or external authority created.

## Reference and boundaries

Use the chemistry registry's standard formation enthalpy convention, 298.15 K
(25 C), 100 kPa. H(T) = n Hf° + C_p (T - 298.15 K). The thermal module's
sensibleEnergyJ is C_p (T - 0 K), a bookkeeping offset, not measured internal
energy. For unchanged samples the offset cancels; for reactions, capacities
can change, so adding absolute-zero bookkeeping to formation enthalpies is
incorrect. Rebase each term separately. Only reacting consumed and produced
moles enter chemical terms; untouched remainder is outside the modeled system.
All selected reactants share an explicit initial temperature and products an
explicit final temperature. Separate thermal participants represent unchanged
mass/phase/material (e.g. insulated, physically separated ballast).

Constant pressure, closed material system: Delta H = Q + W_nonPV,on (including
explicit energy storage transfer as a separate non-PV bookkeeping channel).
Positive flows are into system; negative flows leave. External account balance
changes by minus flow. Delta H = Delta H_chemical + Delta H_sensible.
H = U + pV; if the caller explicitly supplies the system's volume change at
constant reference pressure, W_PV,by = p Delta V and Delta U = Delta H - p Delta V.
A separate matching finite PV work account is mandatory for nonzero PV work,
not an extra debit from Delta H. Without explicit volume model Delta U and PV
work are null, not assumed zero. Constant-volume prediction is rejected:
it needs internal-energy reference conversion, Cv, gas EOS/condensed volume,
and a validated boundary. No inference of mechanical work from reaction heat.
Storage/work allocations are conditional accounting fixtures, not a claim of
conversion feasibility, available Gibbs energy, ATP yield or efficiency.

## Supported data and ranges

All chemical species may participate at 25 C in balanced formal reference
equations (not proof of realizability); direct solid/aqueous sucrose conversion
is rejected pending validated dissolution. Aqueous solute standard states
are not physical liquid inventory phases. No solution Cp or implicit solvent.
For off-reference chemical sensible terms only water-liquid and sucrose-solid
use matched catalog mass-specific heat capacities, and carbon-dioxide uses
37.13 J/(mol K), rounded from NIST Chemistry WebBook CO2 gas-phase Shomate
equation at 298.15 K (Chase 1998):
https://webbook.nist.gov/cgi/cbook.cgi?ID=C124389&Mask=1 .
The CO2 approximation is restricted to 25–30 C. All other species are
reference-only; missing heat capacity is not substituted with a generic gas,
liquid or solid. Catalog unchanged thermal participants use existing Cp at
20–30 C, including approximate bulk wood/stone/charcoal/ash. These deliberately
narrow scenario limits are not measured phase boundaries, uncertainty ranges,
or general phase stability guarantees. Pure phases, ideal reference gas,
constant Cp, no phase transition, solution mixing, pressure corrections or
latent heat. Unsupported temperatures/pressure and phases are rejected.
No heat flow direction/entropy, kinetics, equilibrium reaction extent,
second-law or conversion feasibility model; caller must establish these
before any execution. Separate thermal ballast is assumed thermally coupled
without material mixing.

## API

planEnergyBudget({boundary:'constant-pressure', pressurePa:100000,
  reaction:{equation,available,extentMol,reactantTemperatureC:25,productTemperatureC:25},
  thermal:[], accounts:[{id:'sink',channel:'heat',authorization:'receive',
    balanceJ:0,capacityJ:400000,flowJ:-393510}]})

Reaction optional; thermal-only scenario permitted. Chemistry is re-planned
from balanced equation and actual supplied quantities; requested positive
extent must be fully supported, no clipping. The caller's available amounts
must be authorized; this pure function cannot authenticate ownership.
Each thermal participant has an id, sample and finalTemperatureC; account
ids unique across all explicit participants and accounts. Each account has
finite nonnegative balance/capacity and authorized direction, with one net
transfer. An identity is an opaque canonical controller key; aliases to the
same physical storage or reacting samples cannot be detected here and must
be disallowed at the future coupling boundary. No caller-authored reaction
energy, nutritional metadata or duplicate channels for the same identity.
Unknown top-level and account fields rejected. Accounts describe conditional
finite external storage/heat/work capacity, not a physical heat reservoir
temperature or converter. Actual temperature and second-law constraints
must be validated by the future authority. Frozen results, sorted by identity.

predictAdiabaticTemperature({boundary,pressurePa,reaction?,thermal}) accepts
no external flows and no final temperature fields. Given initial sensible
enthalpy and a prescribed reaction extent, solve common final T = Tref +
(Hs,in - Delta Hchemical)/sum Cp,out. Revalidate full budget and temperature
bounds, reject missing Cp or excessive temperatures (ordinary flame
temperature predictions are deliberately unsupported). Constant pressure
adiabatic includes implicit boundary PV work in H; no internal-energy claim
or physical pressure work credit. Example: one mole carbon oxidation at 25 C
with 100 kg isolated water ballast, 418200 + 37.13 J/K final capacity,
T approximately 25.941 C. Without ballast, reject the extreme extrapolation.
This is conditional on fixed products and idealized thermal equilibration,
not a chemical equilibrium flame calculation.

## Examples and verification

One mole graphite oxidation: Delta H = -393510 J, an explicitly authorized
heat account goes from 0 to 393510 J, or reject if room is 393509 J. Aqueous
glucose -> fructose: +2780 J, a 3000 J authorized source ends with 220 J;
2779 J is rejected. Hydrolysis -14930 J/mol and glucose reference oxidation
-2813850 J/mol separately; no additional gross combustion/dietary food energy.
A 10 kg water ballast warmed 25 -> 30 C absorbs 209100 J of the carbon
reference release; 184410 J remains to be explicitly assigned (fixture:
100000 heat, 50000 shaft, 34410 storage, not asserted physically achievable).
At explicit Delta V=0.001 m3, p Delta V=100 J by system, Delta U=-393610 J
for isothermal carbon oxidation; illustrative boundary fixture, not gas EOS.

Tests reconstruct formation sums from species amounts, sensible changes
from existing absolute-zero solver differences for unchanged samples and
separate species Cp terms, and account differences. Diagnostic logs:
GAIA_ENERGY_EXOTHERMIC, GAIA_ENERGY_ENDOTHERMIC, GAIA_ENERGY_ADIABATIC.
Run npm test and npm run build. Finite normal doubles only, reject overflow,
underflow, swallowed summands, below-resolution account transfers, nonclosing
budgets (64 machine epsilons of largest flow/change scale, no arbitrary
absolute floor). Each actual representable account delta must independently
match its requested flow within 64 epsilons of the flow, not of the account
balance; realized deltas also close the overall budget.
Extremely ill-conditioned or near-zero net budgets may reject, rather than
silently invent energy. Exact capacity check is conservative; no tolerance
permits overdraft. Formation source rounding and Cp uncertainty not propagated.
Lists capped at 256, O(N log N) sorted identities, no time or randomness.

## Future atomic coupling (not implemented)

1. Privileged controller captures inventory revision, reaction sequence,
   exact stable input sample IDs, owners, phase, quantity, temperature, solvent,
   product capacity/owners, thermal participant IDs and energy account
   revisions/permissions. One canonical identity per actual asset; reacting
   aliquots and unchanged thermal participants must be disjoint. No double
   use of nutrition metadata, existing sensible heat or alternate store aliases.
2. Recompute balanced extent and plan from those actual adjacent boundaries;
   establish rate, phase/solution constraints, entropy/free-energy and work
   conversion feasibility, energy destination capacity, pressure/volume model,
   temperature range and heat source/destination transport. Do not infer
   available oxygen, work or ATP from formation enthalpy.
3. Chemistry owns future physical reaction transaction. Stage exact consumed
   masses, unchanged remainders, products and temperatures, all thermal changes,
   external account debits/credits and sequence in one atomic authority. Validate
   C/H/O and mass, energy using independently reconstructed adjacent boundaries,
   unique IDs and each finite storage change before commit. Reject stale or
   insufficient input and roll everything back, including sequence/IDs.
   Do not first credit release then heat or separately debit the same energy.
4. Publish one committed receipt with reaction identity, actual quantities,
   reference convention, input/output temperatures, separate chemical/sensible/
   heat/work/storage/PV terms, source/destination revisions and residual. Replays
   cannot commit twice; a pure plan is not a receipt, capability or reservation.
5. Metabolism may use independently validated absorption, redox/ATP/free-energy
   pathways, heat and work accounts; combustion needs composition, oxygen,
   product phases, temperature-dependent properties and heat loss; engineering
   needs feasible machine work, reservoir and pressure constraints. All reuse
   the common energy budget, never automatic World credits or fictitious
   unlimited sinks/sources.
