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
- Until results are verified, this is an unvalidated research protocol and
  not a recommendation to change defaults.
