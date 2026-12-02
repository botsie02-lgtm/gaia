# Independent integrated feeding audit — Sprint 008

Base 6df0ca8. New QA module only; existing algorithms and production
unchanged. Nutrition-enabled full physical motivated Worlds. Uses the
six-material nutrition inspector at completed ticks and actual adjacent
feed/drink/turnover/time wrappers for focused fixtures. Actual exception
is not inferred from a requested action. Check all paired samples and
authority via existing auditor; count actual elapsed calls and compare
actual pending feedback transition using pure feedback API (integration
check, not independently reimplementing adaptive rules). Long scenarios
reconstruct food and water sample movements across completed ticks;
interleaved unrelated resource allocations/thermal changes permitted.
Verify split-only lifecycle, material totals, modeled sensible energy,
source and reservoir projection, independent sequences, actual relief,
event attribution, capacity, integer turnover carry and elapsed physiology.
Completed-tick score equality is not proof of actual call count.

Independent local evidence checks: Manhattan visible geometry, actual
pre-action source availability, remembered source evidence against genuine
prior observations, current evidence precedence, known terrain graph and
shortest approach step. Exact geographic sets are observer only.
No hidden map supplied to decisions. Count discovery, approach, search,
ordinary exploration and actual commits separately. No-new-sight refers to
pre-action observation associated with the movement, not its causal effect.
Full cargo is post-tick agent-ticks, max consecutive single-agent interval.
Food-only uses zero-capacity water authority; no drinking unless configured.

## Future complete World search recovery acceptance

Candidate remains partial controller, not a World option. Reproduce
existing GAIA_RECOVERY_FULL/PAIR/SENSITIVITY and MIXED_POPULATION logs from
merged baseline and branch CI; no claim of independently written candidate
controller. For future opt-in integrated controller, compare ordinary,
discovery, adaptive, adaptive+discovery and recovery with matched seeds,
resources, biological rates, capacity, memory, range, duration and flags.
Require exact disabled snapshot compatibility, one observation/state update
per individual before all actions, one selected proposal only, stable-ID
actual execution, adjacent physical authority, turnover then elapsed time
then real feedback once. Retain original feed/drink sequence and target.
Positive actual relief resets shared survey episode; zero relief is physical
commit but not success/reset. No relief on rejection, no mandatory-rest
penalty, no second survey substitution. Food/water source retry stamps
separate and bounded, changed actual local evidence/capacity can reopen.
No known approach bypass, hidden resource coords or fictitious cargo
unloading. Distinguish actual next observation after preceding successful
survey from unrelated sight; report exact external novelty separate from
approximate planner progress. Enforce attempt/stagnation caps, pause and
return window, capacity blockage, no pending feedback at completed tick,
fail-stop on partial action/loss/time/feedback. Preserve physical accounting.
Proposed measurable targets: retain 14 near water drinkers and accessible
food feeders; seed7 distant recover at least one drink by 1000 ticks (aim
candidate 9); seed12345 distant recover >=1 by 200; compare full cargo
agent-ticks against AD baseline 11225 (seed7 distant), report delivery
tradeoff, geographic coverage, real consumption, rest, saturation,
condition. No target authorizes hardcoding or abandoning local evidence.
Measure separate food/water first sightings and relief; no survival claim.

## Future chemistry / transformation audit contract

Six-material accounting pinned by nutrition inspector. Existing legacy
five-material auditors reject sucrose. The merged catalog has nine material
definitions; the merged nutrition inspector expressly acknowledges the three
additive definitions without including them in its accounting scope. Actual
graphite, oxygen or carbon-dioxide samples or any enabled referenceChemistry
account (even zero receivedJ) are rejected. Unknown catalog revisions still
reject. Chemistry species registry is not equivalent to inventory catalog. Future QA must
introduce versioned explicit material/phase/species mappings and reference
cp/enthalpy conventions. Transformations need adjacent actual atomic
input/output samples and exact limiting-reactant/stoichiometric balance,
elemental C/H/O and all other elements, net mass and external flux.
Separate reaction enthalpy, sensible heat, latent/chemical energy,
metabolic stores, work and environment exchange; gross and dietary
reference metadata not additive or automatic credit. Hydrolysis consumes
actual water, oxidation consumes actual oxygen; products and waste
explicitly owned, no implicit deletion or creation. Preserve rollback,
revision, independent reaction identity, deterministic continuation.
Current transfer-only audits assume no retired IDs, unchanged material/
phase, monotonic allocation equals live sample growth. Transformation
or consolidation needs explicit retirement/parent-child lineage, consumed
mass and surviving residuals, no ID reuse, transaction/event references
and exact pre/post ownership. Do not weaken prior auditors by filtering
or treating retirements as arbitrary disappearance. Future separate
auditors and opt-in compatibility tests required, coordinate Architecture.
No autonomous digestion, metabolic energy, sustainable survival or full
World restoration established here.

## Actual measured evidence (2026-12-01)

Combined main [CI 46580615165](https://github.com/botsie02-lgtm/gaia/actions/runs/46580615165)
429/429, zero failures/skips, TypeScript/Vite build; #40–44 merged.
First QA commit 51addbe failed TypeScript narrowing of MemoryValue.id.
3036c2b compiled, but 431/436 passed: five new observer fixtures failed
because memory serialization orders kind/id differently than perception.
Corrected field comparison, not the evidence checks or production behavior.
At 8bf8288 [push CI 46581864807](https://github.com/botsie02-lgtm/gaia/actions/runs/46581864807)
and [PR CI 46581872319](https://github.com/botsie02-lgtm/gaia/actions/runs/46581872319)
both passed 436/436, no failures/skips, TypeScript/Vite build.
All 24 complete deterministic reports and snapshot digests identical
between jobs; each fixture independently replayed with a plain World,
exact complete snapshot strings compared. All eight demo/colocated hashes
match merged main World feeding tests. Full reports in CI include individual
discovery/consumption chronology, need scores, movements and sample counts.

### Matched configuration

O ordinary; D discovery-only; A adaptive-only; AD both. All 14 agents,
physical resources, motivated, range2/memory32, food dose .125kg,
synthetic hunger coefficient6.4/kg, food25C; water dose .5kg,
relief1.6/kg, water20C. Turnover rate500000 mg/hour when enabled.
Demo and colocated event capacity4096, others256; colocated only agent149
starts energy12 (matches merged test); other initial positions/energy from
seed. All 1000-tick rows default initial biology. No recovery activation.
First sight range below is dose-sized available sight only; full
individual first-any-sight records also emitted. Dash means no event.
FirstFeed in merged demo is agent136's first feed, not population minimum.

| Scenario | Seed/ticks | Seconds/tick | Food position/kg/capacity | Water position/kg/capacity | Initial hunger/thirst | Thermal | Turnover |
| --- | --- | --- | --- | --- | --- | --- | --- |
| separated | 12345/200 | 300 | (0,0) 4 / 0.25 | (24,16) 7 / 1 | 0.95/0.95 | false | 500000 |
| distant | 7/1000 | 300 | (1,0) 7 / 0.25 | (1,0) 7 / 1 | 0/0 | false | 500000 |
| saturation | 7/1000 | 300 | (26,17) 7 / 0.25 | (26,17) 7 / 1 | 0/0 | false | 500000 |
| demo | 42/40 | 60 | (27,16) 8 / 0.5 | disabled | 0.95/0 | true | off |
| colocated | 42/100 | 60 | (27,16) 8 / 0.5 | (27,16) 20 / 1 | 0.95/0.95 | false | 500000 |
| finite | 42/200 | 300 | (27,16) 0.375 / 0.125 | (27,16) 1.25 / 0.5 | 0.95/0.95 | false | 500000 |

### Feeding, drinking, discovery, relief and capacity

| Scenario | Food discoverers/feeders/feeds | Water discoverers/drinkers/drinks | Hunger/thirst relief | First available food/water range | First feed/drink range | Rejected feeds/drinks | Food blocked/water blocked |
| --- | --- | --- | --- | --- | --- | --- | --- |
| separated-O | 0/0/0 | 11/11/11 | 0.000000/8.800000 | — / 1–20 | — / 1–22 | 0/0 | 0/0 |
| separated-D | 2/1/1 | 13/13/13 | 0.800000/10.400000 | 44–178 / 1–197 | 46–46 / 1–199 | 0/0 | 0/0 |
| separated-A | 0/0/0 | 13/13/14 | 0.000000/11.200000 | — / 1–68 | — / 1–70 | 0/0 | 0/0 |
| separated-AD | 0/0/0 | 11/11/14 | 0.000000/10.930000 | — / 1–61 | — / 1–63 | 0/0 | 0/0 |
| distant-O | 1/1/1 | 1/1/2 | 0.800000/1.213333 | 293–293 / 293–293 | 296–296 / 295–295 | 0/0 | 0/0 |
| distant-D | 8/8/8 | 8/8/12 | 5.523333/8.053333 | 127–994 / 127–994 | 148–997 / 129–996 | 0/0 | 0/0 |
| distant-A | 0/0/0 | 0/0/0 | 0.000000/0.000000 | — / — | — / — | 0/0 | 0/0 |
| distant-AD | 0/0/0 | 0/0/0 | 0.000000/0.000000 | — / — | — / — | 0/0 | 0/0 |
| saturation-O | 14/9/9 | 14/14/14 | 3.986667/6.486667 | 1–17 / 1–17 | 119–146 / 54–99 | 0/0 | 0/0 |
| saturation-D | 14/9/9 | 14/14/14 | 3.986667/6.486667 | 1–17 / 1–17 | 119–146 / 54–99 | 0/0 | 0/0 |
| saturation-A | 14/14/28 | 14/14/14 | 17.170000/6.306667 | 1–17 / 1–17 | 121–339 / 54–106 | 0/0 | 8054/0 |
| saturation-AD | 14/14/27 | 14/14/14 | 16.920000/6.306667 | 1–17 / 1–17 | 121–173 / 54–106 | 0/0 | 6976/0 |
| demo-O | 14/14/14 | 0/0/0 | 11.200000/0.000000 | 1–18 / — | 1–20 / — | 0/0 | 0/0 |
| demo-D | 14/14/14 | 0/0/0 | 11.200000/0.000000 | 1–4 / — | 1–6 / — | 0/0 | 0/0 |
| demo-A | 13/13/13 | 0/0/0 | 10.400000/0.000000 | 1–7 / — | 1–9 / — | 0/0 | 0/0 |
| demo-AD | 14/14/14 | 0/0/0 | 11.200000/0.000000 | 1–4 / — | 1–6 / — | 0/0 | 0/0 |
| colocated-O | 14/14/14 | 14/14/14 | 11.200000/11.200000 | 1–18 / 1–18 | 2–21 / 1–20 | 0/0 | 0/0 |
| colocated-D | 14/14/14 | 14/14/14 | 11.200000/11.200000 | 1–4 / 1–4 | 2–16 / 1–15 | 0/0 | 0/0 |
| colocated-A | 14/14/14 | 14/14/14 | 11.200000/11.200000 | 1–51 / 1–51 | 2–54 / 1–53 | 0/0 | 0/0 |
| colocated-AD | 14/14/14 | 14/14/14 | 11.200000/11.200000 | 1–4 / 1–4 | 2–16 / 1–15 | 0/0 | 0/0 |
| finite-O | 14/2/2 | 9/2/2 | 1.600000/1.600000 | 1–18 / 1–2 | 2–3 / 1–2 | 0/2 | 395/22 |
| finite-D | 14/2/2 | 11/2/2 | 1.600000/1.600000 | 1–4 / 1–2 | 2–3 / 1–2 | 0/2 | 395/22 |
| finite-A | 13/3/3 | 9/2/2 | 2.400000/1.600000 | 1–7 / 1–2 | 2–8 / 1–2 | 0/2 | 587/22 |
| finite-AD | 14/3/3 | 11/2/2 | 2.400000/1.600000 | 1–4 / 1–2 | 2–11 / 1–2 | 0/2 | 584/22 |

### Physical partitions and conservation

| Scenario | Food source/digestive kg | Potable/body/waste kg | Food/water exhaustion tick | Loss +/0 intervals | Total kg | Max global/step energy error J | Samples initial/final/peak |
| --- | --- | --- | --- | --- | --- | --- | --- |
| separated-O | 4/0 | 1.5/0/5.5 | —/— | 132/2668 | 1715 | 0/0 | 137/269/269 |
| separated-D | 3.875/0.125 | 0.5/0.4169921875/6.0830078125 | —/— | 146/2654 | 1715 | 0/0 | 137/285/285 |
| separated-A | 4/0 | 0/0/7 | —/174 | 168/2632 | 1715 | 0/0 | 137/367/367 |
| separated-AD | 4/0 | 0/0/7 | —/154 | 168/2632 | 1715 | 1.1920928955078125e-7/1.1920928955078125e-7 | 137/374/374 |
| distant-O | 6.875/0.125 | 6/0/1 | —/— | 24/13976 | 1798 | 0/0 | 137/243/243 |
| distant-D | 6/1 | 1/0.2919921875/5.7080078125 | —/— | 137/13863 | 1798 | 0/0 | 137/379/379 |
| distant-A | 7/0 | 7/0/0 | —/— | 0/14000 | 1798 | 0/0 | 137/305/305 |
| distant-AD | 7/0 | 7/0/0 | —/— | 0/14000 | 1798 | 0/0 | 137/330/330 |
| saturation-O | 5.875/1.125 | 0/0/7 | —/99 | 168/13832 | 1798 | 0/0 | 137/434/434 |
| saturation-D | 5.875/1.125 | 0/0/7 | —/99 | 168/13832 | 1798 | 0/0 | 137/431/431 |
| saturation-A | 3.5/3.5 | 0/0/7 | —/106 | 168/13832 | 1798 | 0/0 | 137/549/549 |
| saturation-AD | 3.625/3.375 | 0/0/7 | —/106 | 168/13832 | 1798 | 0/0 | 137/557/557 |
| demo-O | 6.25/1.75 | 0/0/0 | —/— | 0/0 | 1688 | 0/0 | 136/181/181 |
| demo-D | 6.25/1.75 | 0/0/0 | —/— | 0/0 | 1688 | 0/0 | 136/181/181 |
| demo-A | 6.375/1.625 | 0/0/0 | —/— | 0/0 | 1688 | 0/0 | 136/179/179 |
| demo-AD | 6.25/1.75 | 0/0/0 | —/— | 0/0 | 1688 | 0/0 | 136/181/181 |
| colocated-O | 6.25/1.75 | 13/0/7 | —/— | 840/560 | 1708 | 0/0 | 137/1073/1073 |
| colocated-D | 6.25/1.75 | 13/0/7 | —/— | 840/560 | 1708 | 0/0 | 137/1073/1073 |
| colocated-A | 6.25/1.75 | 13/0.1005859375/6.8994140625 | —/— | 828/572 | 1708 | 0/0 | 137/1061/1061 |
| colocated-AD | 6.25/1.75 | 13/0/7 | —/— | 840/560 | 1708 | 0/0 | 137/1073/1073 |
| finite-O | 0.125/0.25 | 0.25/0/1 | —/— | 24/2776 | 1681.625 | 0/0 | 137/175/175 |
| finite-D | 0.125/0.25 | 0.25/0/1 | —/— | 24/2776 | 1681.625 | 0/0 | 137/175/175 |
| finite-A | 0/0.375 | 0.25/0/1 | 8/— | 24/2776 | 1681.625 | 0/0 | 137/232/232 |
| finite-AD | 0/0.375 | 0.25/0/1 | 11/— | 24/2776 | 1681.625 | 0/0 | 137/225/225 |

Exact mass in all 24 rows, no energy credit, no automatic digestion or
consolidation. Maximum compensated global/step sensible discrepancy
1.1920928955078125e-7 J in separated-AD; all others zero at recorded
precision. Thermal only demo; modeled sensible heat, not total chemical
energy. Colocated 100 ticks sample growth137→1073 in O/D/AD, 137→1061 A,
with positive losses splitting body water; no automatic retirement.

### Geographic coverage, search and approach

Movement cells moves/no-new-sight/revisited endpoint; genuine pre-action
observations; no causal claim of sight from subsequent move. Survey counts
selected proposals; actual successful movements counted separately.
Retry blocked counts at least one search-only adaptive evaluation blocked.
Population union is not shared individual knowledge.

| Scenario | Union/individual sight | Observed/repeated tile instances | Food search | Food approach | Water search | Water approach | Explore | Other | Survey food/water | Retry blocked search |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| separated-O | 917/6655 | 33219/26564 | 1071/121/71 | 0/0/0 | 1364/237/128 | 18/0/0 | 0/0/0 | 0/0/0 | 0/0 | 0 |
| separated-D | 1761/8900 | 35720/26820 | 934/127/64 | 2/1/0 | 1452/167/103 | 22/0/0 | 6/1/0 | 0/0/0 | 934/1452 | 0 |
| separated-A | 708/3865 | 36350/32485 | 619/179/93 | 0/0/0 | 604/239/146 | 24/2/2 | 66/28/13 | 604/411/307 | 0/0 | 1545 |
| separated-AD | 1162/4184 | 35938/31754 | 596/230/152 | 0/0/0 | 619/192/109 | 49/29/25 | 94/41/11 | 543/361/300 | 596/619 | 1547 |
| distant-O | 1682/14787 | 171999/157212 | 0/0/0 | 0/0/0 | 10705/6160/4320 | 2/0/0 | 417/86/44 | 441/251/173 | 0/0 | 0 |
| distant-D | 1768/20916 | 175662/154746 | 0/0/0 | 0/0/0 | 10291/4642/2433 | 16/0/0 | 580/196/103 | 482/284/197 | 0/10291 | 0 |
| distant-A | 1176/9390 | 179332/169942 | 0/0/0 | 0/0/0 | 5398/3484/2477 | 0/0/0 | 929/419/238 | 2391/2021/1621 | 0/0 | 7251 |
| distant-AD | 1489/10523 | 180742/170219 | 0/0/0 | 0/0/0 | 5375/3343/2122 | 0/0/0 | 1109/559/312 | 2193/1825/1507 | 0/5375 | 7247 |
| saturation-O | 1739/15903 | 173719/157816 | 0/0/0 | 2/1/1 | 10002/5268/3672 | 65/36/24 | 596/219/148 | 665/425/317 | 0/0 | 0 |
| saturation-D | 1768/21155 | 175588/154433 | 0/0/0 | 2/1/1 | 10008/4384/2373 | 65/36/24 | 596/219/148 | 662/424/316 | 0/10008 | 0 |
| saturation-A | 1101/9191 | 179801/170610 | 0/0/0 | 430/372/345 | 4969/3308/2396 | 36/25/17 | 1159/534/351 | 1993/1580/1319 | 0/0 | 6698 |
| saturation-AD | 1682/12123 | 180195/168072 | 0/0/0 | 211/199/189 | 4969/2813/1676 | 36/25/17 | 1773/941/518 | 1581/1230/1001 | 0/4969 | 6705 |
| demo-O | 276/1592 | 7280/5688 | 34/0/0 | 23/0/0 | 0/0/0 | 0/0/0 | 272/27/8 | 170/78/60 | 0/0 | 0 |
| demo-D | 239/1540 | 7280/5740 | 10/0/0 | 23/0/0 | 0/0/0 | 0/0/0 | 301/25/4 | 166/98/76 | 10/0 | 0 |
| demo-A | 295/1563 | 7280/5717 | 35/2/1 | 21/0/0 | 0/0/0 | 0/0/0 | 274/27/8 | 170/79/61 | 0/0 | 22 |
| demo-AD | 239/1540 | 7280/5740 | 10/0/0 | 23/0/0 | 0/0/0 | 0/0/0 | 303/25/4 | 164/98/76 | 10/0 | 0 |
| colocated-O | 356/2461 | 18200/15739 | 0/0/0 | 0/0/0 | 34/0/0 | 23/1/0 | 475/100/54 | 526/305/237 | 0/0 | 0 |
| colocated-D | 339/2301 | 18200/15899 | 0/0/0 | 0/0/0 | 10/0/0 | 23/1/0 | 487/120/72 | 532/377/275 | 0/10 | 0 |
| colocated-A | 369/2440 | 18200/15760 | 0/0/0 | 0/0/0 | 41/6/4 | 23/1/0 | 482/100/53 | 513/308/243 | 0/0 | 26 |
| colocated-AD | 339/2301 | 18200/15899 | 0/0/0 | 0/0/0 | 10/0/0 | 23/1/0 | 489/120/72 | 530/377/275 | 0/10 | 0 |
| finite-O | 1074/5942 | 34290/28348 | 0/0/0 | 0/0/0 | 2331/631/366 | 12/0/0 | 53/5/2 | 36/26/13 | 0/0 | 0 |
| finite-D | 1716/8116 | 35584/27468 | 0/0/0 | 0/0/0 | 2329/335/192 | 14/0/0 | 53/5/2 | 36/26/14 | 0/2329 | 0 |
| finite-A | 693/3902 | 36318/32416 | 6/0/0 | 17/6/10 | 1157/429/262 | 12/0/0 | 208/43/16 | 514/379/298 | 0/0 | 1467 |
| finite-AD | 1162/4275 | 36217/31942 | 6/6/6 | 47/36/43 | 1127/372/215 | 14/0/0 | 214/65/25 | 502/338/256 | 6/1127 | 1493 |

### Work, rest, cargo and condition

| Scenario | Delivered/last tick | Harvested | Full cargo ticks/max | Voluntary/mandatory rest | Mean condition/zero/zero agent-ticks | All action rejects | Elapsed A/B ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| separated-O | 0/— | 0 | 0/0 | 0/336 | 0.340114/0/0 | 0 | 3200/4250 |
| separated-D | 0/— | 0 | 0/0 | 78/292 | 0.349180/0/0 | 0 | 3696/4916 |
| separated-A | 38/190 | 77 | 2051/183 | 768/0 | 0.424356/0/0 | 9 | 3027/4919 |
| separated-AD | 45/188 | 81 | 2185/175 | 788/0 | 0.417261/0/0 | 1 | 4129/5144 |
| distant-O | 91/403 | 96 | 1302/928 | 315/1980 | 0.000000/14/8863 | 6 | 16027/11315 |
| distant-D | 100/927 | 112 | 4308/846 | 630/1824 | 0.000000/14/8514 | 7 | 18256/19758 |
| distant-A | 159/993 | 195 | 11216/846 | 5024/0 | 0.000000/14/8750 | 7 | 19031/16401 |
| distant-AD | 187/977 | 223 | 11225/740 | 5026/0 | 0.000000/14/8750 | 7 | 13778/20378 |
| saturation-O | 134/177 | 143 | 3112/871 | 601/1844 | 0.000000/14/8012 | 6 | 18743/16516 |
| saturation-D | 134/177 | 140 | 2286/871 | 601/1844 | 0.000000/14/8012 | 6 | 22685/26491 |
| saturation-A | 225/1000 | 255 | 9507/773 | 5027/0 | 0.000000/14/7460 | 7 | 24219/23558 |
| saturation-AD | 216/953 | 258 | 10649/795 | 5046/0 | 0.000000/14/7475 | 6 | 23567/23210 |
| demo-O | 18/36 | 37 | 68/14 | 0/0 | 0.999313/0/0 | 2 | 6920/3914 |
| demo-D | 16/30 | 35 | 63/14 | 0/0 | 0.999606/0/0 | 4 | 6216/3610 |
| demo-A | 18/36 | 37 | 95/28 | 0/0 | 0.999043/0/0 | 2 | 6009/4124 |
| demo-AD | 16/30 | 35 | 63/14 | 0/0 | 0.999606/0/0 | 4 | 5780/3668 |
| colocated-O | 83/99 | 99 | 399/32 | 0/178 | 0.995971/0/0 | 5 | 2738/2755 |
| colocated-D | 85/98 | 96 | 347/35 | 0/179 | 0.997335/0/0 | 9 | 2409/3929 |
| colocated-A | 83/99 | 99 | 438/44 | 0/178 | 0.993922/0/0 | 4 | 3775/4060 |
| colocated-AD | 85/98 | 96 | 347/35 | 0/179 | 0.997335/0/0 | 9 | 4075/4079 |
| finite-O | 6/47 | 12 | 307/141 | 12/336 | 0.150055/0/0 | 2 | 3194/3152 |
| finite-D | 6/47 | 12 | 305/141 | 12/336 | 0.150055/0/0 | 2 | 3907/3576 |
| finite-A | 42/172 | 80 | 1987/180 | 784/0 | 0.193780/0/0 | 3 | 3817/2526 |
| finite-AD | 27/151 | 69 | 1988/172 | 800/0 | 0.193581/0/0 | 5 | 4327/3394 |

Timing includes diagnostics and snapshot generation; independent runners,
not isolated production overhead or peak heap. All 1000-tick rows end
all14 condition0. Seed42 demo O/D/A/AD feeds14/14/13/14, actual
hunger relief11.2/11.2/10.4/11.2, agent136 first feed8/4/8/4.
All 4 demos checked 560 actual biology calls each, 55 total actual feed
calls, zero drink/loss, zero adjacent energy error. 100-tick colocated
all 14 feed/drink, 1.75kg digestive, 7kg consumed water, O/D/AD all
7kg waste, A .1005859375kg retained and6.8994140625kg waste.
The finite arm leaves one .125kg food dose under O/D while A/AD exhaust
it at8/11. All leave .25kg subdose water, two rejected drinks each.
Separated seed12345: D one feeder/13 drinkers, O/A/AD zero feeders.
D has two individuals observing available food, only one eats.
A/AD exhaust nearby water without finding distant food, increased
deliveries and cargo saturation, no claim of sustainable survival.
Distant seed7: O one feeder/one drinker, D eight/eight (8 feeds,
12 drinks), A/AD none; AD retains all7kg each, full cargo11225 and
blocked search7247 despite 187 deliveries. Near saturation: A all14
digestive reservoirs full, 28 feeds; AD27 feeds, 13 fully saturated,
remaining .125kg capacity on one. Food remains 3.5/3.625kg respectively.
O/D only9 feeders, 5.875kg remains. All water exhausted by99/106.
Do not freeze behavioural failures as desirable invariants.

### Actual adjacent fixtures

Zero-relief high-needs colocated (13 agents placed at source, one
mandatory-rest): 12 ticks, 52 committed feeds and26 drinks, zero actual
relief on both kinds, 6.5kg digestive, 13kg consumed water, 11.705078125kg
body,1.294921875kg waste. 156 positive/12 zero loss intervals, 168 actual
biology calls, 12 mandatory rests, zero adjacent energy discrepancy.
Adaptive success counts remain unchanged. Committed matter is not
satisfaction. Contention (reversed array): winner136, loser137, one .125kg
food dose committed, one actual authority rejection, 28 zero-rate loss
intervals and28 biology calls over two ticks,24 mandatory rests.
Direct authorization/profile mismatch and duplicate requests rejected,
cross-kind stale authority request rejected unchanged after actual drink,
actual staged transaction rollback (append invalid split to transaction),
successful retry commits once; no elapsed time for direct actions.

Failure after committed feed: injected turnover failure leaves .125kg
digestive, feed sequence1, drink sequence0, cursor0, no biology.
Injected elapsed-biology failure after zero loss leaves same food/sequence
and cursor60000ms, no successful elapsed call. Both completedTick0,
failed latch, one feed event, no replay of subsequent tick/direct action.
These verify synchronous fail-stop, not checkpoint recovery.

### Search recovery reproduction (partial-controller scope)

Reran unchanged merged candidate harness as part of both capture jobs;
6 GAIA_RECOVERY_FULL, 10 PAIR, 5 SENSITIVITY, one MIXED_POPULATION and
one MIXED_SEQUENCE record match merged main byte-for-byte in JSON,
including digests. This is independent execution/measurement comparison,
not independently reimplemented candidate harness. No full World
scheduler, turnover, thermal or environment phases in paired controller.

| Partial scenario | Drinkers old→candidate | Commits | First drink | Relief | Union sight | Full cargo ticks | Delivered | Zero condition |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| seed7-finite-near | 14→14 | 14→14 | 54→54 | 5.753333→5.753333 | 1455→1768 | 10529→3575 | 208→117 | 14→14 |
| seed7-finite-distant | 0→9 | 0→9 | —→129 | 0.000000→7.200000 | 1489→1768 | 11225→3833 | 187→93 | 14→14 |
| distant | 0→2 | 0→3 | —→43 | 0.000000→1.806667 | 1020→1723 | 2097→185 | 51→7 | 0→0 |
| 99-interior | 2→9 | 3→12 | 123→67 | 1.806667→8.640000 | 1175→1744 | 3059→459 | 59→6 | 12→7 |
| 2026-distant | 0→2 | 0→2 | —→43 | 0.000000→1.600000 | 1413→1742 | 2996→494 | 78→0 | 14→12 |
| 42-held-out | 0→2 | 0→3 | —→44 | 0.000000→1.806667 | 1310→1731 | 3486→418 | 35→6 | 14→12 |
| 19-held-out | 0→2 | 0→3 | —→44 | 0.000000→1.806667 | 1372→1719 | 3099→403 | 55→9 | 14→12 |
| unavailable | 0→0 | 0→0 | —→— | 0.000000→0.000000 | 1310→1744 | 3486→0 | 35→0 | 14→14 |
| exhaustion | 2→2 | 2→2 | 1→1 | 1.600000→1.600000 | 1524→1768 | 1800→322 | 57→15 | 0→0 |
| demo | 14→14 | 14→14 | 1→1 | 11.200000→11.200000 | 199→199 | 160→160 | 13→13 | 0→0 |

| Variant | Drinkers/first | Relief | Union | Full cargo ticks | Delivered |
| --- | --- | --- | --- | --- | --- |
| short-budget | 1/329 | 0.8 | 1766 | 750 | 110 |
| no-progress-credit | 5/177 | 4 | 1768 | 2481 | 117 |
| no-cargo-recovery | 9/129 | 7.199999999999999 | 1768 | 4642 | 84 |
| no-switch-margin | 11/125 | 8.799999999999999 | 1768 | 2210 | 96 |
| higher-rest-cost | 9/126 | 7.199999999999999 | 1766 | 3488 | 104 |

Mixed candidate population: 14 feeders/28 feeds,14 drinkers/14 drinks,
actual hunger5.600000000000004/thirst11.200000000000001, food .5kg
source/3.5kg digestive, water13kg source/7kg body, capacity blocked
1313/1341 agent-ticks,12 mandatory rests/8 rejected actions, digest
cd6b07d423635e890d353249cd49215bee5b785fc0f422361af2ede0fe015639.
Seed7 distant candidate9 vs0, full cargo3833 vs11225, deliveries93
vs187; all14 zero condition. Candidate not activated in World.

### Complete snapshot digests

- separated-O: 9fa7baae9de7aa61809e626f7f00f00a3c85a9a6c7a16ad8fe1968097c5d0a70
- separated-D: 6c0c0ebf505ce1827ba2c66e3ad8bb652b56f620838124745f88602e6211659b
- separated-A: 95f0d3519535e61b9878667a9f162502c7e7342557a8dfbd77e7f4c48fe13395
- separated-AD: e63677723c118ca1cbaa52e7a492a1cb50f303bbc50186f5fa191e52aa0173e4
- distant-O: 1bf99fabeeb3c62932a59aff6c6849529006fd515ea85181f2287ad417358034
- distant-D: 2d6ec0578c23d774904d78826e9c23c66aa2906c76724c065bb132c8f39937ab
- distant-A: 6e5ac9534691919218cc450725106611b312350496c7a553145f8c47571827c3
- distant-AD: 7fc83becf4757bdc5f7e1f790843c093a1f2100dafb7a3190780cbdcb5614eb4
- saturation-O: fb16b5ddae53df540401656dadebb29493d9d95bc254dc6c5d0a741f5189026b
- saturation-D: 548c9182e00bacdb42961b03bc94776ef4a76ff143b480e80631d13b06eabdf5
- saturation-A: 8e1fb0552491da20d1ae44533b6c3851413416d20263ad1fb1ac544baf46dd31
- saturation-AD: 9647d97fcdb37dbb13cc2ba0b93dfc3d86fcccc84ab4c3f6af7b43ffaebf5faa
- demo-O: a2d3a4b9089be77f4e2c3c1f1cb3ac6eb093f5f39e4dca1e88b043cd701ffabe
- demo-D: 9424d3b8fc864d3d0cb44c381218d1793aaccc1813f71e5a6c563a3ed46f5352
- demo-A: e891ace60be35020812fb9f3a16e4acf3d10ba49bfb522c5778e40d3b94ff558
- demo-AD: 168355933cbd7b74ef3c11b6c81ee645b33fa7309c63615f48d3f7ae70439d2b
- colocated-O: 0778e6987e59993a6b8232f800633dc95f8612984150e922da08090028de2c05
- colocated-D: 18980c36efcacf35287d0cbb873540c35ea2a481d1e9c4b39a4a546c5527ef18
- colocated-A: 393db39afa8105f76e8b0fab8c55507735c6d417e8fc40987ee80aac825b8a59
- colocated-AD: e5213d685a7032eead604bc9a0c0f44fc63d7df1b635adc6789fe44bd2a2e56a
- finite-O: 9f35cbc68991b756edd74e439eed33df1f734dc438678d2230ce2c117ce5eab1
- finite-D: ee865679ae48a0c720276eac74e4e3212202d18ac1eeef48f26e5ef66bd81c58
- finite-A: fe035da5be4b7a4d3b9d863c1dc1a107401bf1212f3723ff62211ad4f92d1c8c
- finite-AD: ea23fae2a599b61d63bf1ee2a85a7151b1596fa45c4d2e261a66438c979f8dd4

### Reproduce

    npm ci
    npx tsc -p tsconfig.sim.json
    node --test tests/integrated-feeding-audit.test.mjs
    node scripts/benchmark-integrated-feeding.mjs
    node scripts/benchmark-integrated-feeding.mjs --extended
    GAIA_EXTENDED_FEEDING=1 node --test tests/integrated-feeding-audit.test.mjs
    node --test tests/adaptive-search-recovery-baseline.test.mjs
    npm test
    npm run build

Extended capture removed from mandatory CI; optional extended test
replays every long row. Completed-tick and adjacent scopes distinct.
Future chemical/material compatibility must be reviewed by Architecture.
No production changes, no unfinished branch, no full World restoration,
metabolism or sustainable survival claim.


## Sprint 008 finalisation — compatibility boundary (2026-12-02)

Architecture reviewed ca2efa0, PR CI 46583020344 (436/436 passed).
Main 4d20adb114f544ec2b4606a8ad859ba2938c6ab6 includes #45, #47,
#48 and #49; [combined main CI 46780769710](https://github.com/botsie02-lgtm/gaia/actions/runs/46780769710)
469/469, zero failures/skips/cancellations, TypeScript and production build.
Incorporated exact main tree plus the four existing specialist files in
two-parent merge 4323d2ee040348a72e5d95ccb18f03e215aab2d7. No production module, existing audit algorithm,
benchmark builder or historical measurement table changed.

Read WORLD_SEARCH_RECOVERY.md, CHEMICAL_THERMAL_ENERGY.md,
DIGESTIVE_METABOLIC_COMPARTMENTS.md and expanded CHEMISTRY.md.
The integrated controller now has recoveryState, read-only adaptiveState
and goalState projections, recoveryArbitration (including surveyPlanned),
and feedback with actual movedTo on successful move. It deliberately lacks
legacy adaptiveArbitration and surveySelection. The four-policy observer
does not interpret those projections as ordinary adaptive authority.
Both auditFeedingWorld and attachFeedingObserver check searchRecovery
before any tick or method instrumentation; runIntegratedFeeding accepts
only omitted/false recovery in its configuration type and rejects other
values at runtime before World creation. Reject even zero-tick audits.
Pure feedingCapture remains usable for read-only adjacent inventory and
consumption boundary checks regardless of controller; it does not inspect
arbitration. attachFeedingObserver validates the initial actual nutrition
boundary before assigning any wrapper; every later capture retains the
same merged nutrition checks.

The regression tests exercise actual recovery-enabled mixed Worlds
with both adjacent settings and zero/one requested ticks, standalone
observer attachment and factory rejection. They compare whole snapshot,
tick/phase, own method descriptors and callable identities, not only
serialized state. Explicit disabled recovery remains identical to omitted.
Nine catalog definitions, exactly six accounted material keys. Actual
restored PhysicalInventory/PhysicalConsumption pairs hold each new material
individually under an already registered unrelated hub owner, or a reference
heat account with zero receivedJ and only old materials. A deliberately
unsupported shallow test adapter exposes the real pair to capture and audit
entry points, never steps it; this is not full World restoration. Assert
fail-closed without snapshot or wrapper mutation in every case. The
original World pair remains unchanged. No filter, fake inventory or
parallel chemical ledger is passed into nutrition-audit.ts.

### Subsequent independent recovery-enabled feeding audit

This finalisation does not add a fifth comparison policy to the existing
observer. World Systems' integrated recovery tests exist on main; passing
them is not independent QA validation of recovery arbitration. Create a
separate explicit recovery-aware audit entry point, preserving the original
O/D/A/AD measurements and scoped observer. Require:

- Frozen approved tuning, sole recoveryState authority with read-only
  adaptiveState/goalState identity projections. Validate bounded counters,
  food and water rejection stamps, pending survey/return state and completed
  tick restoration of the individual state; no second writable commitment.
- Observe actual one-per-tick local observation/memory/discovery ingest,
  including work and rest. Independently track true unique sightings and
  actual previous movement endpoint, selected waypoint and subsequent
  observation. Attribute novel coverage and approach credit only to the
  corresponding successful survey; no credit for unrelated sight or replaced
  waypoint alone. Distinguish exact observer coverage from approximate
  discovery state. Audit attempt/stagnation caps, retry eligibility,
  actual cargo return/delivery, mandatory rest and no duplicate planning.
- Use actual recoveryArbitration scores/adjustments and surveyPlanned;
  never expect old adaptiveArbitration/surveySelection. Capture actual
  pending recoveryState prior to feedback, compare independently projected
  actual feedback (request identity, status, original target and distinct
  sequence, actual relief, movedTo iff successful movement) with
  resolveSearchRecoveryFeedback/restoreSearchRecoveryState successor.
  Count actual controller calls where instrumentable; pure API equivalence
  is a controller integration check, not independent policy mathematics.
- Reuse unmodified six-material adjacent auditor for real feed/drink/loss/
  time calls, including zero relief, capacity blockage, rejected contention,
  rollback, actual source exclusions and reopening by changed local evidence.
  Verify feeding/drinking, turnover then elapsed biology then single recovery
  feedback; partial failures at each boundary retain earlier commits and
  halt without replay. No movement counted as relief; no hidden stock or
  source position inferred from observer records.
- Run O/D/A/AD/R on matched food-only, nearby mixed, separated, distant,
  finite exhaustion, saturation, zero-sight and held-out scenarios; compare
  full snapshots, per-individual first sightings/commits, relief, true
  coverage, cargo saturation/delivery, rest and condition. Use the existing
  four-policy and partial-controller recovery measurements as distinct
  baselines; report actual integrated changes, including any regressions.
  Never claim sustainable survival from greater exploration or consumption.

### Subsequent independent reaction / energy audit

The merged atomic oxidation executor really retires exhausted reactant
IDs and creates a CO2 product at one revision, with a finite dedicated
reference heat account. This is outside both nutrition and legacy
consumption audits. Future separate reaction observer must capture actual
adjacent inventory/index/account snapshots, revision and authorized request
identities; independently reconstruct consumed quantities from before/after
records, retained remainders and created/retired IDs, not just accept
production plan or receipt. For the reference carbon case, graphite
0.012011 kg/mol and oxygen 0.031998 kg/mol yield CO2 0.044009 kg/mol;
check total mass and C/H/O atoms across actual reactants/products,
untouched material records, owners/phases, limiting extent and finite
capacity. Per-material mass changes are expected under reaction, not
exceptions to old transfer-only conservation. Reconcile monotonic ID
allocation separately from live sample count: exhausted inputs absent
from both ID and owner index, surviving residuals preserve identity,
product IDs fresh, receipt lineage retained and no retired ID reuse.
Verify account/owner authorization, stale revisions, exhaustion,
failed allocation/insufficient heat capacity and atomic rollback of
matter, account, cursor and revision; paired deterministic continuation.
The reference account is received heat bookkeeping only, not spendable
metabolic energy or a physical-temperature reservoir.

Thermal sensibleEnergyJ uses m*cp*T(K), offset from absolute zero.
For unchanged material/capacity the offset cancels across transfer or
temperature change; not across reactions with changed total heat capacity.
Use common reference 298.15 K, 100 kPa for formation enthalpy plus
sensible increments m*cp*(T-298.15 K) (or supported molar terms).
At 25 C all reacting sensible increments vanish; independently reconcile
formation enthalpy decrease with actual increase in finite reference
heat account (393510 J/mol carbon oxidation). Report raw legacy
absolute-zero sensible difference separately, never count it as extra
reaction energy or add the reference heat credit to it. Do not combine
gross/dietary food metadata with reaction release. For future closed
constant-pressure boundary verify signed Delta H = Q + W_nonPV,on
with explicit finite heat, work and storage flows; separate PV work
p Delta V only with an explicit volume model, Delta U = Delta H - p Delta V,
otherwise unknown internal-energy/PV terms. Constant volume requires
independent internal-energy convention, Cv and volume/EOS; do not
equate enthalpy with internal energy. No implicit oxygen, energy sink,
ATP yield, mechanical efficiency or actual heat transport claim.

Digestive planning remains hypothetical: physical observations are not
permission to execute reference plans. Validate actual solution/solute/
solvent mapping, dissolution energetics, oxygen and product compartments,
finite capacities and authorized transport before any later integration.
Audit water counted once, elemental stoichiometry, actual reacted amounts
at declared precision (do not round to ingestion's 1/1024 kg grid),
material/phase/product identity, separate intervals and accepted cursor,
and actual removal of crystal mass before freeing digestive capacity.
Reconcile explicit actual chemical/sensible/storage/heat/work accounts
and any environmental exchanges atomically; no synthetic hunger relief,
no reference plan treated as an actual reaction receipt. Existing
nutrition auditors must stay fail-closed on transformed material or
reference chemistry accounts. No new chemistry, metabolic authority or
general energy-conservation claim in this finalisation.

The original 12 mandatory rows are re-executed by standard CI; the 12
extended rows remain optional using the unchanged benchmark and replay
flag. Historical 24-row measurements are retained as their documented
8bf8288 evidence, not relabeled as new merged-baseline measurements.
