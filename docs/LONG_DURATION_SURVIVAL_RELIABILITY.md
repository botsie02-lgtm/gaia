# Long-duration survival reliability — Sprint 012

Status: independent test-only experiment; no production policy or World activation.
Verified base 3ae391f3c7494551de85fc73e3190769274dba1e, main CI 46811118350,
job 143221281282: 629/629 passed, zero failures/skips/cancellations, standalone
typecheck and build successful. Main includes Sprint 011 PR #73 through #74.

## Reproduced Sprint 011 evidence

The actual post-merge main job emitted GAIA_RELIABILITY_PAIR records. The prior
candidate L compared with M at 200 ticks had these results (14 individuals):

| Scenario | Feeders M/L | Drinkers M/L | Both M/L | Full cargo ticks M/L | Mean condition M/L |
|---|---|---|---|---|---|
| separated 31415 | 10/12 | 1/2 | 1/2 | 1649/64 | .852421/.856271 |
| reversed 31415 | 1/2 | 10/12 | 1/2 | 1649/65 | .901970/.911428 |
| separated 8080 | 11/10 | 2/1 | 2/1 | 1377/79 | .856957/.853350 |
| reversed 8080 | 2/1 | 11/10 | 2/1 | 1379/80 | .914149/.905220 |
| distant both 73 | 0/0 | 0/0 | 0/0 | 1605/0 | .823125/.823125 |

See PR #73 and docs/MIXED_NEEDS_RELIABILITY.md for the complete original
25-pair matrix and sensitivity evidence. The 8080 regressions were lost distant
sightings, not rejection of a known source. Cargo reduction is not equivalent
to reliable survival. Existing 1000-tick single-resource cases reached zero
condition for every individual: condition zero is not death.

## New protocol (fixed before new results)

Extend the existing matched partial-controller harness without modifying the
previous tests or their output. Compare M, L and L72, where L72 is L with the
existing validated maxSurveyMoves override of 72 rather than 48. Stall limit
8 and pause6, default work, context, neglect, source stamps and feedback stay
unchanged. Hypothesis: fewer hard-budget interruptions may improve distant
discovery; conversely longer commitment to exploration may hurt delivery or
other needs. No tuning against new validation results.

Development: 31415 separated/reversed and 42 near-both. Regression: 8080
separated/reversed and 73 distant-both. New validation: 1777 separated,
27183 reversed (not a cryptographically blind holdout). Record completed
boundaries at 200, 600, and where configured 1000 ticks (3h20m, 10h,
16h40m at 60 seconds per tick). Initial hunger/thirst .95, range2, memory32,
14 individuals. Explicit finite scenario stocks 16kg food, 40kg water,
capacity1kg food/2kg water and existing .125kg/.5kg doses. These increased
capacities are experimental scenario parameters, not physiology changes.
Do not confuse this matrix with exact reproduction of original 200-tick cases;
those are preserved in the existing matrix. New larger capacities allow but
do not guarantee multiple positive ingestion receipts. Finite food and water
remain retained; no digestion, turnover, maintenance, thermal or replenishment.
No full authoritative World scheduler claim. Only all-agent pre-action plans
and actual executeAgentAction/completeAgentTick are used, with real receipts,
exact sequence checks and existing mass/sensible energy checks every tick.

GAIA_LONG_SURVIVAL records checkpoint rows with individual condition, needs,
cumulative actual commits/positive relief/zero relief/kg, first sight,
first/last positive commit, longest observed interval without positive relief
(including initial/trailing intervals), cargo and delivery, search moves,
revisits, observed/visited tile counts, survey progress, stock and capacity.
GAIA_LONG_COMPARISON records final aggregate summaries and deterministic
digests. GAIA_LONG_SCARCITY is a separate registered finite-dose fixture.
Global stock checks are privileged observer-only, never passed to policy.
Urgent intervals are exclusively classified in order: insufficient own
capacity, no source with full dose at planning, mandatory rest, nonrequestable
with/without local sight, requestable but cooling, requestable not selected,
selected. This is an evidence classification, not causal proof; global dose
availability does not prove reachability. Earlier individuals can consume
available stock before later actual commits. The urgent threshold is the
existing raw utility .55, not a physical starvation threshold.
Repeated search endpoints and rejected actions are separate waste proxies;
neither proves uselessness. Cargo delivery is real, not assumed.

## Integration gates

- Verify new CI, all old rows and single-resource behaviour unchanged.
- Examine complete new individual and population records, repeated acquisition,
  need-specific gaps, stock exhaustion versus own capacity and lost sight.
- Require no unacceptable worst-case or held-out regression in either need,
  not merely lower cargo or higher population mean.
- Do not broaden L72 to single-resource operation or enable as World mode.
- If justified by results, repeat across fresh layouts and seeds, including
  capacity-limited and actual turnover scenarios coordinated with World
  Systems and Biology. Require authoritative scheduler/receipt parity and
  independent QA before integration. No heuristic is genuine learning.
- The results below validate the experiment execution, not adoption of a policy.

## Final experimental findings — independently recovered CI

Reviewed implementation head `12e18aa87b133921ebbc15c778cc6b666a0f630c`.
[PR CI 46813153823](https://github.com/botsie02-lgtm/gaia/actions/runs/46813153823),
[job 143228152649](https://github.com/botsie02-lgtm/gaia/actions/runs/46813153823/job/143228152649):
631 tests, 631 passed, 0 failed, 0 skipped, 0 cancelled; syntax gate,
standalone TypeScript and production Vite build successful. The run metadata
identifies the reviewed head and pull_request event. Recovered 63 checkpoint
rows, eight final comparison records (24 runs/digests), and one scarcity
fixture from actual job logs. Compared to [main CI 46811118350](https://github.com/botsie02-lgtm/gaia/actions/runs/46811118350)
job 143221281282: all 39 GAIA_MIXED and 74 non-timing GAIA_RELIABILITY JSON
records match byte-for-byte; four timing/heap records differ and are not
deterministic behavioural evidence. Main 629/629. PRs #59 and #73 merged;
#80 and combined review #81 remain draft and unmerged at inspection.
Reviewed branch is two commits ahead of main, zero behind; only this document
and tests/mixed-needs-reliability.test.mjs differ. This finalisation adds
documentation only; CI on the documentation commit is separately required.
The combined review must pick up this documentation before approval.

### Complete checkpoint comparison

S = separated, R = reversed, N = near both, D = distant both. 31415 and 42
development, 8080 and 73 regression, 1777 and 27183 new validation. All rows
are cumulative within a run; do not sum successive checkpoints. 73, 1777 and
27183 stop at 600 ticks. F/W pairs are food/water. Positive = actual receipt
with strictly positive need relief, not distinct individuals. Both = distinct
individuals with at least one positive food AND water receipt; repeat both
requires at least two of each. All 63 rows have zero zero-condition individuals,
and zero zero-relief consumption receipts. Condition is a model scalar, not
mortality or a health measurement.

| Scenario | Tick | Policy | Positive F/W | Individuals F/W | Repeat individuals F/W | Both | Repeat both | Mean condition | Min condition |
|---|---|---|---|---|---|---|---|---|---|
| 31415 S | 200 | M | 10/2 | 10/1 | 0/1 | 1 | 0 | 0.852421 | 0.823125 |
| 31415 S | 200 | L | 12/4 | 12/2 | 0/2 | 2 | 0 | 0.856271 | 0.823125 |
| 31415 S | 200 | L72 | 11/4 | 11/2 | 0/2 | 2 | 0 | 0.853742 | 0.823125 |
| 31415 S | 600 | M | 14/4 | 14/3 | 0/1 | 3 | 0 | 0.596185 | 0.497125 |
| 31415 S | 600 | L | 14/5 | 14/3 | 0/2 | 3 | 0 | 0.622935 | 0.499125 |
| 31415 S | 600 | L72 | 14/6 | 14/4 | 0/2 | 4 | 0 | 0.617850 | 0.485125 |
| 31415 S | 1000 | M | 17/6 | 14/5 | 3/1 | 5 | 0 | 0.361628 | 0.194550 |
| 31415 S | 1000 | L | 19/11 | 14/8 | 5/3 | 8 | 1 | 0.425393 | 0.241627 |
| 31415 S | 1000 | L72 | 15/7 | 14/5 | 1/2 | 5 | 0 | 0.367993 | 0.183130 |
| 31415 R | 200 | M | 1/10 | 1/10 | 0/0 | 1 | 0 | 0.901970 | 0.823125 |
| 31415 R | 200 | L | 2/12 | 2/12 | 0/0 | 2 | 0 | 0.911428 | 0.823125 |
| 31415 R | 200 | L72 | 2/11 | 2/11 | 0/0 | 2 | 0 | 0.902578 | 0.823125 |
| 31415 R | 600 | M | 3/18 | 3/14 | 0/4 | 3 | 0 | 0.781083 | 0.582125 |
| 31415 R | 600 | L | 3/22 | 3/14 | 0/8 | 3 | 0 | 0.814027 | 0.589125 |
| 31415 R | 600 | L72 | 4/21 | 4/14 | 0/7 | 4 | 0 | 0.796206 | 0.540125 |
| 31415 R | 1000 | M | 5/29 | 5/14 | 0/13 | 5 | 0 | 0.659299 | 0.466598 |
| 31415 R | 1000 | L | 8/34 | 8/14 | 0/13 | 8 | 0 | 0.714261 | 0.433318 |
| 31415 R | 1000 | L72 | 5/29 | 5/14 | 0/12 | 5 | 0 | 0.660793 | 0.399353 |
| 42 N | 200 | M | 11/12 | 11/11 | 0/1 | 11 | 0 | 0.933582 | 0.823125 |
| 42 N | 200 | L | 10/11 | 10/10 | 0/1 | 10 | 0 | 0.931154 | 0.823125 |
| 42 N | 200 | L72 | 11/12 | 11/11 | 0/1 | 11 | 0 | 0.933582 | 0.823125 |
| 42 N | 600 | M | 17/28 | 14/14 | 3/13 | 14 | 3 | 0.926468 | 0.792325 |
| 42 N | 600 | L | 19/29 | 14/14 | 5/12 | 14 | 5 | 0.903723 | 0.597025 |
| 42 N | 600 | L72 | 18/27 | 14/14 | 4/11 | 14 | 4 | 0.894770 | 0.523225 |
| 42 N | 1000 | M | 25/38 | 14/14 | 11/14 | 14 | 11 | 0.906139 | 0.767769 |
| 42 N | 1000 | L | 25/38 | 14/14 | 11/14 | 14 | 11 | 0.891921 | 0.597025 |
| 42 N | 1000 | L72 | 26/40 | 14/14 | 12/13 | 14 | 12 | 0.889855 | 0.500865 |
| 8080 S | 200 | M | 11/4 | 11/2 | 0/2 | 2 | 0 | 0.856957 | 0.823125 |
| 8080 S | 200 | L | 10/2 | 10/1 | 0/1 | 1 | 0 | 0.853350 | 0.823125 |
| 8080 S | 200 | L72 | 8/2 | 8/1 | 0/1 | 1 | 0 | 0.851978 | 0.823125 |
| 8080 S | 600 | M | 14/8 | 14/5 | 0/3 | 5 | 0 | 0.640214 | 0.496925 |
| 8080 S | 600 | L | 14/6 | 14/4 | 0/2 | 4 | 0 | 0.612264 | 0.493525 |
| 8080 S | 600 | L72 | 14/3 | 14/2 | 0/1 | 2 | 0 | 0.582571 | 0.484125 |
| 8080 S | 1000 | M | 19/13 | 14/9 | 5/4 | 9 | 1 | 0.461843 | 0.239227 |
| 8080 S | 1000 | L | 17/11 | 14/9 | 3/2 | 9 | 1 | 0.402182 | 0.190687 |
| 8080 S | 1000 | L72 | 18/12 | 14/11 | 4/1 | 11 | 0 | 0.432854 | 0.273257 |
| 8080 R | 200 | M | 2/11 | 2/11 | 0/0 | 2 | 0 | 0.914149 | 0.823125 |
| 8080 R | 200 | L | 1/10 | 1/10 | 0/0 | 1 | 0 | 0.905220 | 0.823125 |
| 8080 R | 200 | L72 | 1/8 | 1/8 | 0/0 | 1 | 0 | 0.900420 | 0.823125 |
| 8080 R | 600 | M | 5/20 | 5/14 | 0/6 | 5 | 0 | 0.807210 | 0.581425 |
| 8080 R | 600 | L | 4/19 | 4/14 | 0/5 | 4 | 0 | 0.786444 | 0.569525 |
| 8080 R | 600 | L72 | 2/19 | 2/14 | 0/5 | 2 | 0 | 0.770165 | 0.536625 |
| 8080 R | 1000 | M | 9/28 | 9/14 | 0/11 | 9 | 0 | 0.694307 | 0.462901 |
| 8080 R | 1000 | L | 8/28 | 8/14 | 0/11 | 8 | 0 | 0.640852 | 0.406340 |
| 8080 R | 1000 | L72 | 9/26 | 9/14 | 0/10 | 9 | 0 | 0.621564 | 0.467819 |
| 73 D | 200 | M | 0/0 | 0/0 | 0/0 | 0 | 0 | 0.823125 | 0.823125 |
| 73 D | 200 | L | 0/0 | 0/0 | 0/0 | 0 | 0 | 0.823125 | 0.823125 |
| 73 D | 200 | L72 | 0/0 | 0/0 | 0/0 | 0 | 0 | 0.823125 | 0.823125 |
| 73 D | 600 | M | 1/1 | 1/1 | 0/0 | 1 | 0 | 0.477318 | 0.463125 |
| 73 D | 600 | L | 4/4 | 4/4 | 0/0 | 4 | 0 | 0.506268 | 0.463125 |
| 73 D | 600 | L72 | 1/1 | 1/1 | 0/0 | 1 | 0 | 0.466196 | 0.463125 |
| 1777 S | 200 | M | 13/1 | 13/1 | 0/0 | 1 | 0 | 0.857107 | 0.823125 |
| 1777 S | 200 | L | 12/1 | 12/1 | 0/0 | 1 | 0 | 0.855935 | 0.823125 |
| 1777 S | 200 | L72 | 11/2 | 11/2 | 0/0 | 2 | 0 | 0.855485 | 0.823125 |
| 1777 S | 600 | M | 13/3 | 13/3 | 0/0 | 2 | 0 | 0.609587 | 0.555325 |
| 1777 S | 600 | L | 14/3 | 14/3 | 0/0 | 3 | 0 | 0.598273 | 0.541525 |
| 1777 S | 600 | L72 | 14/3 | 14/3 | 0/0 | 3 | 0 | 0.610964 | 0.508125 |
| 27183 R | 200 | M | 1/8 | 1/8 | 0/0 | 1 | 0 | 0.899720 | 0.823125 |
| 27183 R | 200 | L | 1/10 | 1/10 | 0/0 | 1 | 0 | 0.904770 | 0.823125 |
| 27183 R | 200 | L72 | 1/10 | 1/10 | 0/0 | 1 | 0 | 0.902870 | 0.823125 |
| 27183 R | 600 | M | 4/19 | 4/13 | 0/6 | 3 | 0 | 0.763535 | 0.489125 |
| 27183 R | 600 | L | 5/18 | 5/13 | 0/5 | 5 | 0 | 0.778586 | 0.463125 |
| 27183 R | 600 | L72 | 5/21 | 5/14 | 0/7 | 5 | 0 | 0.794137 | 0.638125 |

### Actual relief, stocks and gaps

Gap is the longest observed run of ticks without strictly positive relief,
including initial and trailing gaps; it is not time spent continuously hungry.
Mean maximum gap averages the 14 individual maxima. Full-horizon gap count
identifies individuals with no positive receipt. First sight is not ingestion.
Stocks in kg are actual remaining source holdings, not own capacity.

| Scenario | Tick | Policy | Relief F/W | Mean max gap F/W | Worst gap F/W | No relief F/W | Sight individuals F/W | Stock kg F/W |
|---|---|---|---|---|---|---|---|---|
| 31415 S | 200 | M | 8.000000/1.001333 | 187.4/196.6 | 200/200 | 4/13 | 10/2 | 14.75/39 |
| 31415 S | 200 | L | 9.600000/2.002667 | 177.4/194.9 | 200/200 | 2/12 | 12/2 | 14.5/38 |
| 31415 S | 200 | L72 | 8.800000/2.002667 | 186.7/194.9 | 200/200 | 3/12 | 11/2 | 14.625/38 |
| 31415 S | 600 | M | 11.200000/2.601333 | 504.1/580.9 | 599/600 | 0/11 | 14/5 | 14.25/38 |
| 31415 S | 600 | L | 11.200000/2.802667 | 523.9/569.3 | 599/600 | 0/11 | 14/3 | 14.25/37.5 |
| 31415 S | 600 | L72 | 11.200000/3.602667 | 510.2/568.4 | 599/600 | 0/10 | 14/7 | 14.25/37 |
| 31415 S | 1000 | M | 13.153333/4.201333 | 843.4/899.6 | 999/1000 | 0/9 | 14/10 | 13.875/37 |
| 31415 S | 1000 | L | 14.755333/7.172000 | 881.1/855.2 | 999/1000 | 0/6 | 14/11 | 13.625/34.5 |
| 31415 S | 1000 | L72 | 11.906000/4.402667 | 866.4/921.6 | 999/1000 | 0/9 | 14/11 | 14.125/36.5 |
| 31415 R | 200 | M | 0.800000/8.000000 | 196.7/187.4 | 200/200 | 13/4 | 2/10 | 15.875/35 |
| 31415 R | 200 | L | 1.600000/9.600000 | 194.9/177.4 | 200/200 | 12/2 | 2/12 | 15.75/34 |
| 31415 R | 200 | L72 | 1.600000/8.800000 | 194.9/186.7 | 200/200 | 12/3 | 2/11 | 15.75/34.5 |
| 31415 R | 600 | M | 2.400000/14.288000 | 581.0/474.2 | 600/599 | 11/0 | 5/14 | 15.625/31 |
| 31415 R | 600 | L | 2.400000/16.498000 | 569.4/439.7 | 600/598 | 11/0 | 3/14 | 15.625/29 |
| 31415 R | 600 | L72 | 3.200000/16.098000 | 568.6/447.1 | 600/598 | 10/0 | 6/14 | 15.5/29.5 |
| 31415 R | 1000 | M | 4.000000/22.378667 | 908.9/572.4 | 1000/807 | 9/0 | 10/14 | 15.375/25.5 |
| 31415 R | 1000 | L | 6.400000/24.222667 | 853.1/561.3 | 1000/997 | 6/0 | 11/14 | 15/23 |
| 31415 R | 1000 | L72 | 4.000000/21.692667 | 921.7/591.8 | 1000/973 | 9/0 | 11/14 | 15.375/25.5 |
| 42 N | 200 | M | 8.800000/9.200667 | 174.2/173.9 | 200/200 | 3/3 | 11/11 | 14.625/34 |
| 42 N | 200 | L | 8.000000/8.400667 | 177.6/177.4 | 200/200 | 4/4 | 10/10 | 14.75/34.5 |
| 42 N | 200 | L72 | 8.800000/9.200667 | 173.9/173.4 | 200/200 | 3/3 | 11/11 | 14.625/34 |
| 42 N | 600 | M | 12.745333/18.192000 | 507.9/329.3 | 598/539 | 0/0 | 14/14 | 13.875/26 |
| 42 N | 600 | L | 13.850000/19.121333 | 506.3/352.5 | 597/529 | 0/0 | 14/14 | 13.625/25.5 |
| 42 N | 600 | L72 | 13.262667/17.848667 | 521.1/350.2 | 598/533 | 0/0 | 14/14 | 13.75/26.5 |
| 42 N | 1000 | M | 17.344667/23.601333 | 641.2/493.9 | 994/811 | 0/0 | 14/14 | 12.875/21 |
| 42 N | 1000 | L | 17.174667/24.257333 | 599.9/483.9 | 996/742 | 0/0 | 14/14 | 12.875/21 |
| 42 N | 1000 | L72 | 17.801333/24.842000 | 586.6/439.6 | 883/645 | 0/0 | 14/14 | 12.75/20 |
| 8080 S | 200 | M | 8.800000/2.002667 | 175.0/195.0 | 200/200 | 3/12 | 12/2 | 14.625/38 |
| 8080 S | 200 | L | 8.000000/1.001333 | 186.0/196.6 | 200/200 | 4/13 | 10/1 | 14.75/39 |
| 8080 S | 200 | L72 | 6.400000/1.001333 | 193.6/196.6 | 200/200 | 6/13 | 8/1 | 15/39 |
| 8080 S | 600 | M | 11.200000/4.604000 | 522.9/542.9 | 599/600 | 0/9 | 14/5 | 14.25/36 |
| 8080 S | 600 | L | 11.200000/3.602667 | 508.8/561.0 | 599/600 | 0/10 | 14/4 | 14.25/37 |
| 8080 S | 600 | L72 | 11.200000/1.801333 | 502.9/595.6 | 599/600 | 0/12 | 14/2 | 14.25/38.5 |
| 8080 S | 1000 | M | 14.279333/8.189333 | 818.9/819.0 | 999/1000 | 0/5 | 14/9 | 13.625/33.5 |
| 8080 S | 1000 | L | 13.233333/7.602667 | 860.9/868.1 | 998/1000 | 0/5 | 14/9 | 13.875/34.5 |
| 8080 S | 1000 | L72 | 13.708667/9.001333 | 828.8/798.4 | 999/1000 | 0/3 | 14/11 | 13.75/34 |
| 8080 R | 200 | M | 1.600000/8.800000 | 195.1/175.0 | 200/200 | 12/3 | 2/12 | 15.75/34.5 |
| 8080 R | 200 | L | 0.800000/8.000000 | 196.7/186.0 | 200/200 | 13/4 | 1/10 | 15.875/35 |
| 8080 R | 200 | L72 | 0.800000/6.400000 | 196.7/193.6 | 200/200 | 13/6 | 1/8 | 15.875/36 |
| 8080 R | 600 | M | 4.000000/15.498667 | 543.1/470.8 | 600/599 | 9/0 | 5/14 | 15.375/30 |
| 8080 R | 600 | L | 3.200000/14.606000 | 561.1/466.6 | 600/599 | 10/0 | 5/14 | 15.5/30.5 |
| 8080 R | 600 | L72 | 1.600000/14.997333 | 595.7/462.7 | 600/599 | 12/0 | 2/14 | 15.75/30.5 |
| 8080 R | 1000 | M | 7.200000/20.964000 | 818.7/595.1 | 1000/995 | 5/0 | 9/14 | 14.875/26 |
| 8080 R | 1000 | L | 6.400000/21.039333 | 852.9/636.7 | 1000/997 | 6/0 | 8/14 | 15/26 |
| 8080 R | 1000 | L72 | 7.200000/20.076000 | 818.2/643.7 | 1000/995 | 5/0 | 9/14 | 14.875/27 |
| 73 D | 200 | M | 0.000000/0.000000 | 200.0/200.0 | 200/200 | 14/14 | 0/0 | 16/40 |
| 73 D | 200 | L | 0.000000/0.000000 | 200.0/200.0 | 200/200 | 14/14 | 0/0 | 16/40 |
| 73 D | 200 | L72 | 0.000000/0.000000 | 200.0/200.0 | 200/200 | 14/14 | 0/0 | 16/40 |
| 73 D | 600 | M | 0.800000/0.800000 | 584.3/584.2 | 600/600 | 13/13 | 1/1 | 15.875/39.5 |
| 73 D | 600 | L | 3.200000/3.200000 | 552.3/552.0 | 600/600 | 10/10 | 4/4 | 15.5/38 |
| 73 D | 600 | L72 | 0.800000/0.800000 | 596.6/596.6 | 600/600 | 13/13 | 1/1 | 15.875/39.5 |
| 1777 S | 200 | M | 10.400000/0.800000 | 164.9/196.7 | 200/200 | 1/13 | 13/1 | 14.375/39.5 |
| 1777 S | 200 | L | 9.600000/0.800000 | 170.8/196.7 | 200/200 | 2/13 | 12/1 | 14.5/39.5 |
| 1777 S | 200 | L72 | 8.800000/1.600000 | 174.1/196.1 | 200/200 | 3/12 | 11/2 | 14.625/39 |
| 1777 S | 600 | M | 10.400000/2.400000 | 547.5/564.3 | 600/600 | 1/11 | 13/3 | 14.375/38.5 |
| 1777 S | 600 | L | 11.200000/2.400000 | 522.5/585.6 | 599/600 | 0/11 | 14/3 | 14.25/38.5 |
| 1777 S | 600 | L72 | 11.200000/2.400000 | 514.4/576.3 | 599/600 | 0/11 | 14/3 | 14.25/38.5 |
| 27183 R | 200 | M | 0.800000/6.400000 | 196.7/192.6 | 200/200 | 13/6 | 1/8 | 15.875/36 |
| 27183 R | 200 | L | 0.800000/8.000000 | 196.7/185.9 | 200/200 | 13/4 | 1/10 | 15.875/35 |
| 27183 R | 200 | L72 | 0.800000/8.000000 | 196.7/188.9 | 200/200 | 13/4 | 1/10 | 15.875/35 |
| 27183 R | 600 | M | 3.200000/14.547333 | 548.8/478.9 | 600/600 | 10/1 | 4/13 | 15.5/30.5 |
| 27183 R | 600 | L | 4.000000/13.784000 | 557.0/480.8 | 600/600 | 9/1 | 6/13 | 15.375/31 |
| 27183 R | 600 | L72 | 4.000000/16.051333 | 542.8/437.9 | 600/598 | 9/0 | 5/14 | 15.375/29.5 |

### Urgent opportunity classification

Cumulative urgent agent-ticks, raw utility >= .55. Exclusive first-match
classification; capacity/scarcity precede rest and route classifications.
No sight below means nonrequestable AND no current local sight; it does not
prove never observed, global absence, or global unreachability. A seen source
may lack a known route. Counts are not causal attribution and exclude
subthreshold intervals. All 63 matrix rows have zero capacity, scarce and
cooling classifications. Selected is a plan, not a successful receipt.

| Scenario | Tick | Policy | Urgent F/W | Rest F/W | Unseen F/W | Seen no route F/W | Not selected F/W | Selected F/W |
|---|---|---|---|---|---|---|---|---|
| 31415 S | 200 | M | 1260/2646 | 156/314 | 1078/2328 | 0/1 | 0/0 | 26/3 |
| 31415 S | 200 | L | 1080/2622 | 120/314 | 928/2302 | 0/0 | 0/0 | 32/6 |
| 31415 S | 200 | L72 | 1256/2622 | 156/314 | 1071/2302 | 0/0 | 0/0 | 29/6 |
| 31415 S | 600 | M | 1741/7628 | 228/989 | 1475/6628 | 0/2 | 0/0 | 38/9 |
| 31415 S | 600 | L | 1307/7217 | 156/879 | 1113/6329 | 0/0 | 0/0 | 38/9 |
| 31415 S | 600 | L72 | 1705/7206 | 228/936 | 1439/6255 | 0/3 | 0/0 | 38/12 |
| 31415 S | 1000 | M | 1741/12086 | 228/1308 | 1475/10758 | 0/5 | 0/0 | 38/15 |
| 31415 S | 1000 | L | 1307/11077 | 156/1128 | 1113/9922 | 0/3 | 0/0 | 38/24 |
| 31415 S | 1000 | L72 | 1705/12000 | 228/1407 | 1439/10572 | 0/6 | 0/0 | 38/15 |
| 31415 R | 200 | M | 2646/1260 | 314/156 | 2328/1078 | 1/0 | 0/0 | 3/26 |
| 31415 R | 200 | L | 2622/1080 | 314/120 | 2302/928 | 0/0 | 0/0 | 6/32 |
| 31415 R | 200 | L72 | 2622/1256 | 314/156 | 2302/1071 | 0/0 | 0/0 | 6/29 |
| 31415 R | 600 | M | 7628/2598 | 989/306 | 6628/2245 | 2/0 | 0/0 | 9/47 |
| 31415 R | 600 | L | 7217/1970 | 881/214 | 6327/1706 | 0/0 | 0/0 | 9/50 |
| 31415 R | 600 | L72 | 7206/2327 | 936/264 | 6256/2013 | 2/0 | 0/0 | 12/50 |
| 31415 R | 1000 | M | 11611/3798 | 1140/385 | 10451/3344 | 5/0 | 0/0 | 15/69 |
| 31415 R | 1000 | L | 10182/3025 | 996/276 | 9159/2681 | 3/0 | 0/0 | 24/68 |
| 31415 R | 1000 | L72 | 11132/3832 | 1200/396 | 9911/3371 | 6/0 | 0/0 | 15/65 |
| 42 N | 200 | M | 1079/1068 | 120/120 | 919/919 | 0/0 | 29/0 | 11/29 |
| 42 N | 200 | L | 1115/1105 | 132/132 | 947/947 | 0/0 | 26/0 | 10/26 |
| 42 N | 200 | L72 | 1079/1068 | 120/120 | 919/919 | 0/0 | 29/0 | 11/29 |
| 42 N | 600 | M | 1152/1236 | 144/156 | 956/1039 | 0/0 | 38/0 | 14/41 |
| 42 N | 600 | L | 1467/1641 | 192/216 | 1223/1384 | 0/0 | 38/0 | 14/41 |
| 42 N | 600 | L72 | 1685/1671 | 216/216 | 1417/1417 | 0/0 | 38/0 | 14/38 |
| 42 N | 1000 | M | 1152/1803 | 144/180 | 956/1579 | 0/0 | 38/0 | 14/44 |
| 42 N | 1000 | L | 1467/1980 | 192/252 | 1223/1681 | 0/0 | 38/0 | 14/47 |
| 42 N | 1000 | L72 | 1685/1820 | 216/228 | 1417/1554 | 0/0 | 38/0 | 14/38 |
| 8080 S | 200 | M | 1024/2624 | 121/314 | 873/2304 | 0/0 | 0/0 | 30/6 |
| 8080 S | 200 | L | 1195/2646 | 145/315 | 1024/2328 | 0/0 | 0/0 | 26/3 |
| 8080 S | 200 | L72 | 1289/2646 | 157/315 | 1112/2328 | 0/0 | 0/0 | 20/3 |
| 8080 S | 600 | M | 1375/6854 | 180/860 | 1157/5979 | 0/0 | 0/0 | 38/15 |
| 8080 S | 600 | L | 1627/7340 | 216/889 | 1373/6439 | 0/0 | 0/0 | 38/12 |
| 8080 S | 600 | L72 | 1973/7833 | 276/1008 | 1659/6819 | 0/0 | 0/0 | 38/6 |
| 8080 S | 1000 | M | 1375/10444 | 180/1165 | 1157/9252 | 0/0 | 0/0 | 38/27 |
| 8080 S | 1000 | L | 1627/11385 | 216/1152 | 1373/10206 | 0/0 | 0/0 | 38/27 |
| 8080 S | 1000 | L72 | 1973/10684 | 276/1296 | 1659/9355 | 0/0 | 0/0 | 38/33 |
| 8080 R | 200 | M | 2624/1024 | 314/121 | 2304/873 | 0/0 | 0/0 | 6/30 |
| 8080 R | 200 | L | 2646/1195 | 315/145 | 2328/1024 | 0/0 | 0/0 | 3/26 |
| 8080 R | 200 | L72 | 2646/1289 | 315/157 | 2328/1112 | 0/0 | 0/0 | 3/20 |
| 8080 R | 600 | M | 6854/2327 | 872/255 | 5967/2025 | 0/0 | 0/0 | 15/47 |
| 8080 R | 600 | L | 7340/2623 | 889/305 | 6437/2271 | 0/0 | 0/0 | 14/47 |
| 8080 R | 600 | L72 | 7833/2702 | 1008/336 | 6819/2316 | 0/0 | 0/0 | 6/50 |
| 8080 R | 1000 | M | 9374/3809 | 1020/351 | 8327/3396 | 0/0 | 0/0 | 27/62 |
| 8080 R | 1000 | L | 10434/4507 | 1008/384 | 9402/4058 | 0/0 | 0/0 | 24/65 |
| 8080 R | 1000 | L72 | 10555/4883 | 1176/528 | 9352/4293 | 0/0 | 0/0 | 27/62 |
| 73 D | 200 | M | 2800/2800 | 336/336 | 2464/2464 | 0/0 | 0/0 | 0/0 |
| 73 D | 200 | L | 2800/2800 | 336/336 | 2464/2464 | 0/0 | 0/0 | 0/0 |
| 73 D | 200 | L72 | 2800/2800 | 336/336 | 2464/2464 | 0/0 | 0/0 | 0/0 |
| 73 D | 600 | M | 8181/8180 | 1012/1012 | 7165/7165 | 0/0 | 3/0 | 1/3 |
| 73 D | 600 | L | 7736/7732 | 948/948 | 6772/6772 | 0/0 | 12/0 | 4/12 |
| 73 D | 600 | L72 | 8354/8353 | 1056/1056 | 7294/7294 | 0/0 | 3/0 | 1/3 |
| 1777 S | 200 | M | 935/2646 | 96/312 | 804/2331 | 0/0 | 0/0 | 35/3 |
| 1777 S | 200 | L | 1016/2646 | 108/312 | 876/2331 | 0/0 | 0/0 | 32/3 |
| 1777 S | 200 | L72 | 1078/2638 | 120/312 | 929/2320 | 0/0 | 0/0 | 29/6 |
| 1777 S | 600 | M | 1335/7542 | 144/910 | 1156/6623 | 0/0 | 0/0 | 35/9 |
| 1777 S | 600 | L | 1085/7840 | 120/912 | 927/6919 | 0/0 | 0/0 | 38/9 |
| 1777 S | 600 | L72 | 1377/7495 | 168/900 | 1171/6586 | 0/0 | 0/0 | 38/9 |
| 27183 R | 200 | M | 2646/1303 | 313/157 | 2330/1126 | 0/0 | 0/0 | 3/20 |
| 27183 R | 200 | L | 2646/1204 | 312/144 | 2331/1034 | 0/0 | 0/0 | 3/26 |
| 27183 R | 200 | L72 | 2646/1242 | 313/145 | 2330/1071 | 0/0 | 0/0 | 3/26 |
| 27183 R | 600 | M | 7178/3045 | 885/348 | 6281/2650 | 0/0 | 0/0 | 12/47 |
| 27183 R | 600 | L | 7294/2746 | 884/275 | 6394/2417 | 0/0 | 0/1 | 16/53 |
| 27183 R | 600 | L72 | 7095/2423 | 900/288 | 6180/2085 | 0/0 | 0/0 | 15/50 |

### Work, navigation and delivery

Seen/visited are sums of individual distinct tiles, not a population union.
Revisit is a successful search move ending on a previously visited tile; it
does not prove wasted work. Survey state counters are separate from moves.
Cargo full is cumulative agent-ticks. Offers/chosen are local delivery-only
mechanism diagnostics, not actual delivered units.

| Scenario | Tick | Policy | Full/loaded ticks | Harvest/delivered units | Delivery offers/chosen | Search/revisit | Seen/visited | Survey novel/approach/repeated | Rejected |
|---|---|---|---|---|---|---|---|---|---|
| 31415 S | 200 | M | 1649/1951 | 55/16 | 0/0 | 2070/138 | 8554/2194 | 1883/161/14 | 0 |
| 31415 S | 200 | L | 64/85 | 19/16 | 0/0 | 2043/152 | 8601/2213 | 1836/164/32 | 0 |
| 31415 S | 200 | L72 | 64/85 | 19/16 | 0/0 | 2123/173 | 8586/2205 | 1885/182/45 | 0 |
| 31415 S | 600 | M | 6583/7012 | 109/74 | 0/0 | 6069/870 | 16985/5671 | 4323/1606/130 | 0 |
| 31415 S | 600 | L | 462/588 | 101/92 | 0/0 | 5808/875 | 16883/5583 | 4211/1501/88 | 0 |
| 31415 S | 600 | L72 | 359/490 | 94/94 | 0/0 | 5927/885 | 17091/5580 | 4348/1455/113 | 0 |
| 31415 S | 1000 | M | 10716/11171 | 134/107 | 0/0 | 10070/2155 | 21236/8492 | 5828/3993/236 | 0 |
| 31415 S | 1000 | L | 2043/2203 | 128/113 | 0/0 | 9643/2043 | 21273/8352 | 5739/3722/172 | 0 |
| 31415 S | 1000 | L72 | 1355/1496 | 109/100 | 0/0 | 10379/2243 | 21964/8686 | 6162/4002/202 | 0 |
| 31415 R | 200 | M | 1649/1951 | 55/16 | 0/0 | 2070/138 | 8554/2194 | 1883/161/14 | 0 |
| 31415 R | 200 | L | 65/86 | 19/16 | 0/0 | 2043/152 | 8602/2214 | 1836/164/32 | 0 |
| 31415 R | 200 | L72 | 65/86 | 19/16 | 0/0 | 2123/173 | 8589/2206 | 1885/182/45 | 0 |
| 31415 R | 600 | M | 6554/6958 | 96/60 | 0/0 | 6168/932 | 16955/5663 | 4345/1676/137 | 0 |
| 31415 R | 600 | L | 459/576 | 95/92 | 0/0 | 5773/856 | 16765/5503 | 4196/1483/87 | 0 |
| 31415 R | 600 | L72 | 449/556 | 94/94 | 0/0 | 5900/858 | 17040/5540 | 4349/1432/108 | 0 |
| 31415 R | 1000 | M | 10647/11086 | 131/107 | 0/0 | 9748/2134 | 20510/8138 | 5610/3912/216 | 0 |
| 31415 R | 1000 | L | 1251/1447 | 155/148 | 0/0 | 8618/1729 | 20158/7838 | 5301/3161/151 | 0 |
| 31415 R | 1000 | L72 | 681/921 | 139/134 | 0/0 | 9524/1992 | 20924/8226 | 5757/3585/172 | 0 |
| 42 N | 200 | M | 917/1346 | 158/127 | 0/0 | 830/60 | 5275/1627 | 735/90/2 | 3 |
| 42 N | 200 | L | 407/750 | 137/120 | 0/0 | 857/67 | 5533/1660 | 757/84/12 | 3 |
| 42 N | 200 | L72 | 466/752 | 134/121 | 0/0 | 863/72 | 5497/1658 | 768/82/10 | 3 |
| 42 N | 600 | M | 2869/3664 | 309/294 | 0/0 | 1270/133 | 9368/3681 | 1035/223/11 | 4 |
| 42 N | 600 | L | 2111/2848 | 279/267 | 0/0 | 1689/185 | 10111/3813 | 1365/288/35 | 3 |
| 42 N | 600 | L72 | 1813/2570 | 294/285 | 0/0 | 1600/236 | 9933/3706 | 1246/324/29 | 4 |
| 42 N | 1000 | M | 4828/5823 | 397/382 | 0/0 | 2603/457 | 13143/5521 | 1776/787/32 | 4 |
| 42 N | 1000 | L | 4328/5367 | 374/350 | 2/2 | 2843/548 | 13401/5627 | 1907/863/67 | 4 |
| 42 N | 1000 | L72 | 3569/4662 | 380/371 | 0/0 | 2402/492 | 12820/5311 | 1634/699/66 | 4 |
| 8080 S | 200 | M | 1377/1958 | 56/15 | 0/0 | 2048/117 | 8378/2178 | 1877/146/16 | 0 |
| 8080 S | 200 | L | 79/95 | 18/15 | 0/0 | 2070/124 | 8579/2238 | 1906/139/16 | 0 |
| 8080 S | 200 | L72 | 79/95 | 18/15 | 0/0 | 2166/161 | 8534/2220 | 1931/196/29 | 0 |
| 8080 S | 600 | M | 6056/6783 | 138/105 | 0/0 | 5495/750 | 15994/5413 | 4015/1330/141 | 1 |
| 8080 S | 600 | L | 325/441 | 81/78 | 0/0 | 5877/830 | 17030/5685 | 4225/1547/96 | 0 |
| 8080 S | 600 | L72 | 280/327 | 50/47 | 0/0 | 6445/941 | 17530/5860 | 4585/1743/104 | 0 |
| 8080 S | 1000 | M | 10285/11119 | 171/138 | 0/0 | 9303/1957 | 20560/8137 | 5590/3387/314 | 1 |
| 8080 S | 1000 | L | 976/1119 | 108/102 | 0/0 | 9901/2124 | 21055/8473 | 5675/3964/252 | 0 |
| 8080 S | 1000 | L72 | 1650/1780 | 104/86 | 0/0 | 9765/1913 | 21051/8386 | 5822/3708/224 | 0 |
| 8080 R | 200 | M | 1379/1959 | 56/15 | 0/0 | 2048/117 | 8382/2179 | 1877/146/16 | 0 |
| 8080 R | 200 | L | 80/96 | 18/15 | 0/0 | 2070/124 | 8579/2238 | 1906/139/16 | 0 |
| 8080 R | 200 | L72 | 80/96 | 18/15 | 0/0 | 2166/161 | 8534/2220 | 1931/196/29 | 0 |
| 8080 R | 600 | M | 6051/7005 | 109/77 | 0/0 | 5921/810 | 16657/5590 | 4298/1473/141 | 1 |
| 8080 R | 600 | L | 562/634 | 70/65 | 0/0 | 6022/849 | 17259/5749 | 4325/1591/97 | 0 |
| 8080 R | 600 | L72 | 419/445 | 33/30 | 0/0 | 6567/952 | 17948/5940 | 4702/1734/118 | 0 |
| 8080 R | 1000 | M | 9689/11120 | 176/150 | 0/0 | 9057/1749 | 20377/8008 | 5596/3213/240 | 1 |
| 8080 R | 1000 | L | 1245/1434 | 151/142 | 0/0 | 9170/1925 | 20378/8050 | 5409/3529/225 | 0 |
| 8080 R | 1000 | L72 | 1442/1524 | 77/68 | 0/0 | 10181/2063 | 21312/8547 | 5948/3953/273 | 0 |
| 73 D | 200 | M | 1605/2097 | 41/0 | 0/0 | 2212/145 | 8640/2254 | 1983/197/18 | 0 |
| 73 D | 200 | L | 0/0 | 0/0 | 0/0 | 2212/154 | 8730/2316 | 1984/183/31 | 0 |
| 73 D | 200 | L72 | 0/0 | 0/0 | 0/0 | 2312/178 | 8891/2299 | 2028/215/55 | 0 |
| 73 D | 600 | M | 6733/7531 | 67/27 | 0/0 | 6448/880 | 17474/5938 | 4607/1706/123 | 0 |
| 73 D | 600 | L | 314/384 | 48/46 | 0/0 | 6074/814 | 17145/5796 | 4367/1574/123 | 1 |
| 73 D | 600 | L72 | 0/5 | 2/0 | 0/0 | 6812/987 | 17873/6087 | 4707/1984/108 | 0 |
| 1777 S | 200 | M | 1331/1520 | 57/15 | 0/0 | 2062/160 | 8591/2178 | 1849/172/28 | 0 |
| 1777 S | 200 | L | 88/116 | 18/15 | 0/0 | 2059/146 | 8360/2235 | 1833/175/39 | 0 |
| 1777 S | 200 | L72 | 88/120 | 20/15 | 0/0 | 2150/138 | 8753/2243 | 1947/143/48 | 0 |
| 1777 S | 600 | M | 6763/6989 | 81/39 | 0/0 | 6238/984 | 16906/5706 | 4354/1671/201 | 0 |
| 1777 S | 600 | L | 492/555 | 39/36 | 0/0 | 6294/950 | 17276/5865 | 4417/1720/146 | 0 |
| 1777 S | 600 | L72 | 589/670 | 63/57 | 0/0 | 6289/931 | 17241/5807 | 4432/1671/174 | 0 |
| 27183 R | 200 | M | 1931/1986 | 56/14 | 0/0 | 2076/120 | 8674/2214 | 1899/145/20 | 0 |
| 27183 R | 200 | L | 82/107 | 18/15 | 0/0 | 2071/178 | 8467/2210 | 1819/211/28 | 0 |
| 27183 R | 200 | L72 | 82/107 | 18/15 | 0/0 | 2162/133 | 8716/2263 | 1946/189/16 | 0 |
| 27183 R | 600 | M | 6703/6814 | 107/80 | 0/0 | 5921/863 | 16610/5566 | 4172/1582/156 | 0 |
| 27183 R | 600 | L | 236/335 | 64/58 | 0/0 | 6017/879 | 16739/5699 | 4229/1632/149 | 0 |
| 27183 R | 600 | L72 | 272/398 | 68/67 | 0/0 | 6008/880 | 16963/5602 | 4262/1630/105 | 0 |

### Final run digests

| Scenario | Ticks | M | L | L72 |
|---|---|---|---|---|
| 31415 S | 1000 | 4e2a820da58a9a75feb0e23ed7561ba9ce71c33303d04f2ef359fdfd29a79635 | c08b735d4f99d27d4c91c16ff72888c1cd349670cb0145636dbf913e620e272b | 7a2c60f3460f59c1ffe3387fd346081dad3add408deb2ce7248cad9252b582a1 |
| 31415 R | 1000 | b0d2f2c9a9406f08febad2ca95aa90f53c81e0a5ccf615d9a79301753aee5b5c | cc1a78169c6020e0b89c45aa3b4255b4ba29c965cf3aab42cc43701cfc41e981 | 1c5b0c5a78c47ab457bf032392128a666712a1b320372b077fa01f492bb00464 |
| 42 N | 1000 | c3ceb560d1f23309fb4e44e2365c14fd10a4b3b4576e5648ed36c5a94b6d1a37 | 467985e0f160c54618939c955abbf92a07f0d1e88b36a4cd1ce9c1ca755baf3b | 7c4e822974b666736f633d2ed0ba444d18b726b27d3d1bb2fb169ffdbde83072 |
| 8080 S | 1000 | 48322eef696cc8e47651e931836f7aca45e9c695e2a1b4c0ca241641a3d20e14 | 265b01295c67fdf029159cdb4931086a00b278b75b536e460ad28ae60ddf11b2 | 44f3414840de61488327209c67b746ee76104d80c313c133cc3b6c3c173782ae |
| 8080 R | 1000 | e232af77b33c717787c2b5cae2a3d63e5817ccd7fdc4b5bd62abdd808838ea59 | adf3f7052d998606477f859adfab2942296e9970d68fe8f8142d0728261df08f | 07a4ce0fb83609bf2fea97f818df08557ba8de7ec6587f80966b88eaf6779318 |
| 73 D | 600 | 44b91f36e5e26c52a3795e69f98f07a4601c87a7969ac64ee65008fcd27ef769 | 7b80ca79be4f247cdc57f8c3e4e1b4cbc42448002e56a428872847e09f82e4de | 61cdfa30fa140fd3826840e94e5ddae1d30fe755adddd4c2302931953d4e62cc |
| 1777 S | 600 | 4beecb6110a40fe0d8f2c5f2eb2ece56ad56c085899988002e29d0185669d43e | 230eb1b695f7fd6afd8ce3fb66b968cfb1b24ecf7ef14c2dd5722e6b5b95daab | 9d488dbd43cbde60bbfc9900ce2b1c9108520337ef49be64404e43f8ee8ac9bd |
| 27183 R | 600 | 60880b266784ce597a1b1897ff827af4ac6e75d3fa788a7fccac1b0524324e93 | 5e74d209446ade0975caa930d86dbef702f6c10dd446f0a07133e05a52234cca | aae4a8b9665cf2fb8040e9452ad55280783b91e994cbbc7ede2ad374b65bb900 |

### Interpretation and adverse evidence

- 31415 separated and reversed: L improves late both-consumer counts from
  5 to 8 in each at 1000 ticks, with mean condition .3616→.4254 and
  .6593→.7143. L72 falls back to five in each; separated L72 minimum .1831
  is worse than M .1945 and L .2416, reversed L72 .3994 worse than both.
  Reversed L minimum .4333 also falls below M .4666 despite the mean gain.
  Separated L has only one repeated-both individual, reversed none.
- Near-both 42: everyone eventually consumes both with all three policies.
  L72 reaches 26/40 positive receipts versus L and M 25/38, but mean
  condition .8899 is below .8919 and .9061; minimum .5009 is below .5970
  and .7678. More intake and less full cargo do not ensure better timing
  or individual condition. At 600 ticks L72 minimum .5232 vs L .5970
  and M .7923; at 200 L loses one both-consumer.
- 8080 separated: L worse than M in both count at 200/600, and mean at
  all checkpoints. L72 loses more at 200 and 600 (only two both at 600,
  versus L four and M five). It recovers to 11 at 1000 vs nine each, but
  repeated-both is zero vs one each and mean .4329 < M .4618. Reversed:
  L72 both counts 1/2/9 vs L 1/4/8 and M 2/5/9; final water receipts 26
  vs 28/28 and mean .6216 vs L .6409 and M .6943. No repeated-both.
- Distant-both 73: no acquisition by 200 under any policy. At 600 M/L/L72
  both 1/4/1; L72 delivers zero units (M27/L46), mean .4662 vs .4773/.5063,
  even though full cargo is zero and summed sight is greater than L.
  Thirteen of fourteen receive neither need relief under L72.
- New validation 1777: L72 gains one both-consumer at 200 but loses a
  feeder vs L and two vs M. At 600 M/L/L72 both 2/3/3 and positive F/W
  13/3,14/3,14/3. L72 mean .6110 beats M .6096 and L .5983, but minimum
  .5081 is worse than .5553/.5415, and water mean maximum gap 576 ticks
  vs M564/L586. No repeat-both.
- New validation 27183: at 200 L72 matches L receipts/both but lower mean;
  at 600 L72 5/21 positive receipts, five both, all 14 drinkers; L 5/18,
  five both, 13 drinkers; M 4/19, three both, 13 drinkers. L72 improves
  mean/minimum .7941/.6381 vs L .7786/.4631 and M .7635/.4891; no
  repeat-both, nine never receive positive food relief. Longer budget
  helps this layout but fails the cross-layout worst-case gate. These
  two validation workloads stop at 600; no extrapolation to 1000.
- Final checkpoint per workload sums (different horizons, not a single
  population): M/L/L72 positive food 93/100/93, water 137/147/139;
  both individuals 48/59/53, repeat-both 12/13/12; full cargo ticks
  66364/10885/9558, delivered units 1030/995/883. L72 cargo lower overall
  but delivery falls and both-needs performance is worse than L. L's
  sole additional delivery offers/chosen in this matrix are two/two in
  near-both 42. Do not attribute broad gains to this mechanism.
- All matrix source stocks retain at least 12.75 kg food and 20 kg
  water at checkpoint boundaries; no urgent full-dose scarcity or own
  capacity classifications. Most urgent intervals in separated/distant
  cases are nonrequestable without sight, with smaller mandatory rest
  contributions. Seen-but-nonrequestable evidence exists (e.g. 31415);
  no cooling classifications, few not-selected intervals (near-both
  food, distant-both food, and 27183 L water). This supports improving
  local discovery/route reacquisition ahead of additional score bonuses,
  not proof of a globally impossible route or a single causal mechanism.
- Missing digestive processing, absorption and metabolism remain separate
  limitations: no retained food clearance, water turnover or physical
  energy conversion in these partial controllers. Even repeated ingestion
  is only prototype relief and zero condition is not death. Absence of
  capacity binding in these particular urgent intervals does not establish
  sustainable survival. Real retained stocks and finite capacities will
  eventually limit indefinite ingestion without supported turnover.
- Scarcity positive control (200 ticks, one dose of each): stocks 0/0 kg,
  actual positive F/W 1/1, both 1, rejected 2.
  Classified scarce F/W 2574/2587; capacity F/W 0/0.
  Earlier actual commits can exhaust stock between planning and execution.
  No positive capacity classification in this fixture: the test demonstrates scarcity and its classification precedence, not an independently exercised capacity-blocked urgent interval. A separate available-stock/filled-own-capacity positive control is needed.

### Recommendation to Principal Architecture

Accept Sprint 012 as a documented isolated research experiment only; do not
activate M/L/L72, change defaults, or merge from this specialist. Do not tune
the survey budget against 1777/27183. Next phase should preregister a
local-evidence route reacquisition and bounded exploration experiment:
distinguish first sight, stale observation, memory eviction, path request
feasibility, actual approach interruption and actual receipt; use only the
individual's own bounded observations, memory and outcomes. Compare matched
M/L/L72 baselines without changing physiology, preserve historical controls,
include fresh layouts/seeds and explicit positive controls for stock,
own-capacity, stale memory, blocked path and arbitration. Measure worst
individual gaps and condition, repeated both acquisition, delivery and
search cost; no default adoption on mean or cargo improvements alone.
Coordinate with Biology/World Systems for a separate authoritative turnover
and digestive-processing parity evaluation once approved; no invented
digestion, replenishment, relief, or learning. QA independently verifies
receipts and deterministic replay. No World scheduler, policy source, physical
inventory, executor, CI configuration or test changes in this finalisation.
