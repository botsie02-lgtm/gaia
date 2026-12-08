# ICCC-0 — Individual intrinsic curiosity: research and candidate architecture

Status: design-only proposal, 2026-12-08. Intelligence 3; supervising Architecture V3.
No implementation, tests, default activation, communication, shared cognition,
host access or new action authority is authorized by this document. Await explicit
ICCC-1 approval. This plan depends on the founder directive in [PR #90](https://github.com/botsie02-lgtm/gaia/pull/90),
head 820b9ad65f3d011fea42314eb398287ab71931c7, not yet merged at inspection.

## 1. Recovered baseline and obligations

Main 0f39bbcb86194bc7749653ba2a1fc169c2fef70a is the verified Git ref and
merge commit of Architecture PR #89. Combined CI 717/717 is reported by
Architecture; [post-merge main run 47969075273](https://github.com/botsie02-lgtm/gaia/actions/runs/47969075273),
job 147150237708, independently verified completed success on the exact main
SHA (push event). Actual job logs: 717 tests, 717 passed, 0 failed, 0 skipped,
0 cancelled; both diagnostic syntax gates, standalone typecheck and Vite build
passed. Recheck current main immediately before any ICCC-1 implementation.
PR #90 remains draft/unmerged. This branch is based on merged main, not #90;
it adds only this plan and does not duplicate or alter the permanent directive.

Reviewed AGENTS, PROJECT_BRIEF, ARCHITECTURE, ROADMAP, PERCEPTION, MEMORY,
WORLD_SEARCH_RECOVERY, MIXED_NEEDS_RELIABILITY, LONG_DURATION_SURVIVAL_RELIABILITY,
MOTIVATED_AGENTS, ADAPTIVE_MOTIVATION_RECOVERY, ADAPTIVE_SEARCH_RECOVERY,
BOUNDED_RESOURCE_DISCOVERY, NAVIGATION_RECOVERY, WORLD_DIGESTIVE_SOLVENT_INTEGRATION
and the motivation/navigation source interfaces. PR #80 is now merged; its
experimental findings remain binding: M/L/L72 terminal both-consumer sums
48/59/53, full cargo ticks 66364/10885/9558, deliveries 1030/995/883. Longer
survey budget is not a default improvement. Scarcity was not the main matrix
failure; nonrequestable without current sight dominated. This is a classification,
not proof of global route impossibility. Independent saturated-capacity control,
stale/evicted knowledge, route reacquisition, interruption and held-out
survival reliability remain outstanding. ICCC is not a replacement for that
work. Run the existing controls unchanged; do not activate M, L or L72.

Current contracts: immutable observeAgent projection; owner-scoped AgentMemory
with bounded current/stale/absent records (evicted means unknown); existing
discovery state tracks geography and survey targets, not truth or cognition;
decideMotivatedAgent ranks water, food, rest, gather and explore using biology
and local evidence; decideSearchRecovery wraps adaptive/discovery and owns its
pending feedback, with 48 moves/8 stall/6 pause; mixed and reliability variants
are standalone experiments. Actual receipt/endpoint, not proposed intent,
drives feedback. World plans all individuals before stable-ID execution,
turnover, optional solvent provisioning, biology, feedback and completion/
maintenance boundaries. Preserve actual matter, energy, relief and allocator
authority. Digestive solvent is opt-in; fine transport, dissolution,
hydrolysis, absorption, metabolism and production streaming history are
inactive. Full World restoration is not supported by existing search-recovery
contracts. Do not claim it from an isolated cognitive snapshot.

## 2. Research comparison and choice

This is a targeted review of publication abstracts, accessible publication
pages and the Architecture reference set, not a systematic review or a
replication. No paper supplies GAIA-ready thresholds or scientific physical
coefficients. Evidence types and limitations:

| Mechanism and source | Demonstrated / proposed | Transfer and limitation |
|---|---|---|
| Oudeyer, Kaplan & Hafner 2007, Intelligent Adaptive Curiosity [1]; Oudeyer & Kaplan typology [2] | Developmental robotics/computational mechanisms that favor improvement in prediction, rather than maximal surprise; typology of intrinsic motives | Compare progress on comparable tasks; avoid mastered and persistently unpredictable domains. Not a universal biological law. |
| Portelas et al. 2020 ALP-GMM [3] | Teacher curricula in parameterized RL locomotion, including varying learnability | Absolute progress can select deteriorating tasks; use signed improvement and explicit change/reprobe handling instead. GAIA has no external teacher allocating worlds. |
| Pathak et al. 2017 ICM [4] | Self-supervised inverse/forward prediction in game environments | Actual action-observation pairs provide labels; use a bounded count predictor, not a neural model or scalar error reward. Action controllability does not remove every source of noise. |
| Burda et al. 2019 [5] | Curiosity-only RL across 54 benchmarks; stochastic limitations | Raw error and novelty are inadequate, particularly random or changing stimuli; require noisy-TV and aliasing controls. |
| Houthooft et al. 2016 VIME [6] | Approximate Bayesian information gain on dynamics parameters in RL experiments | Distinguish uncertainty about a model from outcome randomness; costly variational inference deferred. No claim of measured bits without an explicit probability model. |
| Friston et al. 2015 [7] | Active inference framework combines epistemic and pragmatic value | Separate inquiry utility and survival opportunity cost; not implementation of active inference/free energy. |
| Colas et al. 2022 [8] | Survey of autotelic goal-conditioned RL, learned goal encodings and achievement functions | Local self-generated typed questions with verifiable completion criteria; not general goal invention, language or RL. |
| Federated inference and belief sharing 2024 [9] | Theoretical distributed inference under shared generative-model assumptions | Later local messages with evidence/provenance, conflicting hypotheses and dependence-aware fusion; never shared omniscience or automatic consensus. |
| Lazaridou et al. 2017 [10]; Lowe et al. 2019 [11] | Learned referential coordination in constrained games; misleading communication metrics demonstrated | Later social learning requires causal channel ablation, receiver improvement, transfer, and cost accounting, not correlated messages or a claim of natural language. |
| Bongard, Zykov & Lipson 2006 [12] | Robot infers own structure from actuation/sensation and uses it for locomotion | Later self-model grounded in own verified action outcomes and capabilities; not consciousness or identity inference. |
| Wang et al. 2020 Enhanced POET [13] | Algorithmically generated challenges and solutions in bounded benchmark domains | Later developmental curricula with transfer and increasing challenge diversity, not proof of limitless development; no alteration of authoritative laws or hidden curriculum in GAIA. |

Chosen initial method: bounded, local epistemic state + explicit question
generation + prequential prediction progress + bounded uncertainty-reduction
opportunities. Novelty is a limited cold-start signal, not a currency. Compare
against simpler methods; if prediction progress adds no measured value,
do not retain complexity merely for a more impressive label. Hardcode the
capability contract (every cognitive entity can own it), not interests,
conclusions, or identical action schedules. A rock/physical inventory is not
a cognitive entity. No new human-like emotion, sentience or experience points.

References (publication pages):
[1] https://doi.org/10.1109/TEVC.2006.890271
[2] https://www.frontiersin.org/journals/neurorobotics/articles/10.3389/neuro.12.006.2007/full
[3] https://proceedings.mlr.press/v100/portelas20a.html
[4] https://proceedings.mlr.press/v70/pathak17a.html
[5] https://arxiv.org/abs/1808.04355
[6] https://proceedings.neurips.cc/paper/2016/hash/abd815286ba1007abfbb8415b83ae2cf-Abstract.html
[7] https://pubmed.ncbi.nlm.nih.gov/25689102/
[8] https://doi.org/10.1613/JAIR.1.13554
[9] https://pubmed.ncbi.nlm.nih.gov/38056542/
[10] https://arxiv.org/abs/1612.07182
[11] https://arxiv.org/abs/1903.05168
[12] https://pubmed.ncbi.nlm.nih.gov/17110570/
[13] https://proceedings.mlr.press/v119/wang20l.html

## 3. Authority and proposed data contracts

Proposed TypeScript-shaped schema, not source code. Use fixed typed numeric
keys/closed enums; no arbitrary strings, scripts, free-form questions or host
references. World-scoped owner identity supplied by trusted controller; no
global registry passed to policy. The first isolated harness binds a single
world namespace externally and rejects cross-world restore even for same
numeric agent IDs; production world identity schema is an open dependency.

    CuriosityStateV1 {
      version: 1; ownerId; worldScope; configVersion;
      lastObservedTick; lastResolvedTick; nextInvestigationSequence;
      topics: TopicRecord[<=32]; novelty: RegionCounter[64];
      active: Investigation | null; pending: PredictionTicket | null;
      rollingActionBudget: {epoch; attempts; probeAttempts};
      recentEvidence: EvidenceStamp[<=64];
      metrics: bounded saturating counters;
    }
    TopicKey = {kind: 'terrain-check' | 'known-source-recheck' |
                'frontier-observation' | 'local-move-outcome';
                targetKey; contextKey; epoch};
    TopicRecord {
      key; firstTick; lastTick; lastEvidenceTick; status;
      attempts; successes; consecutiveNoGain; retryAt;
      outcomeCounts: uint16[<=4];
      olderLoss: uint16[<=8]; recentLoss: uint16[<=8];
      sampleCount; lastResolvedSignature; evidenceRefs[<=2];
    }
    Investigation {
      ownerId; sequence; topicKey; originEvidenceRef; createdTick;
      expiryTick; attemptsLeft; localTarget; predicate;
      status: 'open' | 'interrupted' | 'resolved' | 'expired' | 'blocked';
    }
    PredictionTicket {
      ownerId; investigationSequence; plannedTick; topicKey;
      requestedAction; predictedDistributionQ; expectedObservationTick;
      committedEndpointOrReceipt: null | BoundedActualOutcomeRef;
    }
    EvidenceStamp {
      ownerId; logicalTick; kind; semanticTarget; signature;
      actionSequenceOrObservationIndex; origin: 'local-observation' |
        'own-actual-outcome'; evidenceValue; supersedesRefOrNull;
    }

Records describe what was observed at a tick, not eternal truth. A question,
prediction, observation, hypothesis and verified result are distinct types.
Candidate generation takes immutable Observation, matching MemorySnapshot,
own capability/need and existing local decision/config contracts, prior
curiosity snapshot and detached actual feedback. It never takes World, global
inventory, unseen geometry, global event history, seed, other agents' private
memory, host clock or observer-only coverage. Public geometry only as already
permitted by existing navigation contract. No direct use of privileged stock
diagnostics. Current source sight and remembered sources obey existing
physical consumption projection permissions.

First candidate task families: (a) inspect a locally evidenced reachable
frontier from known passable terrain; (b) recheck a remembered stale source
or changed local terrain using an existing legal move; (c) predict a
subsequent permitted observation of a known target or own resolved move
outcome. Only finite predicate vocabulary, e.g. 'this tile is visible at
next observation' / 'this remembered ID is present at its last observed
location when visible'. Do not infer absent when occluded; no unsupported
food/chemical property inference. A frontier discovery and a known-source
recheck are not automatically survival success. Urgent reacquisition stays
under survival policy, not curiosity. Reuse existing route/search primitives
with known terrain and bounded path work, no hidden waypoints, no new action
kind, no invented physical sensing. Initially restrict optional investigations
to existing legal movement/observation, never consume/harvest/transform solely
for curiosity. No passive wait action invented for experiment. Passive
observations are recorded separately, never charged or credited as active
investigation without matched ticket.

## 4. Evidence, uncertainty and progress (candidate v1)

Begin with small categorical predictors, e.g. binary visible-source presence
at a remembered location, or actual success/rejection of a known local move
in a declared context. Missing/occluded, interrupted, forced rest, stale or
unmatched feedback are censored, not negative labels. Distinguish successful
movement from verified new information. Define context keys only from
permitted evidence (task family, target or region, observed terrain/action
class, bounded recency epoch). Do not pool incomparable outcomes or use
future facts. A predictor estimates outcomes, not the world's hidden state.

For K supported outcomes, use symmetric pseudocount 1 and predictive
p_i=(n_i+1)/(sum(n)+K), with exact deterministic integer quantization
(e.g. Q=1024 and largest-remainder ties by outcome enum). Prequential
multiclass Brier loss = sum_i (p_i - 1[i=y])^2 / 2 in [0,1].
Record prediction before observing label; score only matched actual
outcome; then update count vector. Counts halve by floor at fixed saturation
threshold (e.g. total 4096); this forgetting is a modeling choice, not
evidence of change. Keep two chronological eight-sample loss windows per
topic; require 16 comparable samples before signed progress =
max(0, mean(old)-mean(recent)). Report negative progress separately, no
absolute-error reward. Low support explicitly unknown. For held-out evaluation
freeze predictor on disjoint evaluator sequences and compare Brier loss
against uniform, frequency and last-value controls; test no leakage and
report sample counts. Training/prequential improvement alone does not prove
generalization.

Uncertainty representation: finite unresolved question state, evidence age,
contradictions, count support and predictive dispersion; distinguish unknown
due to no evidence from irreducible variation. Predictive entropy or Gini
includes aleatoric variability and is not reducible uncertainty. Use a
bounded support proxy U = 1/(1+n) for candidate prioritization only (not
Bayesian information gain or calibrated confidence). A change in an observed
semantic fact updates evidence and can reopen a question; contradictory
evidence preserves provenance and temporal context, not fictional certainty.
A verified visibility/known-target predicate is resolved only when observed,
not when selected. Question closure counts are separate from learned
prediction. Raw errors, uncertainty and observed movement cannot award XP,
skills, nutrition, condition or energy.

Novelty: reuse owned memory and bounded regional counters where available;
an approximate repeat flag only, not a permanent exact visited map.
Canonical semantic evidence identity (owner, tick, target, kind, value and
actual source index) prevents duplicate processing; repeated same fact at
later ticks refreshes recency, not new discovery. A legitimate new temporal
sample may train the outcome predictor but earns no duplicate discovery.
Monotone accepted tick and single consumed ticket guard replay even after
ring eviction. Store last semantic signature per retained topic, bounded
approximate region counts; eviction makes old evidence unknown, not novel
with certainty. No exact lifelong novelty claim with bounded state. Count
unique lifelong discoveries only in independent evaluator history. Cold
start probes are limited globally, not reset by topic eviction or key churn.
On contradiction distinguish new actual evidence from mere time passage;
never turn a count decay/eviction into positive information.

Proposed decision rule (experimental, dimensionless, not scientific constants):
after hard safety/feasibility checks, rate feasible candidates by
S = (P + U/4 + N/8) / (1 + localRouteSteps), where P is signed-positive
progress, U is the support proxy and N is a binary bounded novelty indicator.
Use integer fixed-point comparisons, stable canonical key ties; no global
reward addition to survival scores. Only one cold-start probe/16-tick epoch
from a previously unresolved topic; regular candidate actions limited by
rolling budget. Known resolved topics not eligible except explicit changed
evidence or scheduled bounded recheck. Before enough samples, a topic can
continue within the ordinary investigation budget only if a concrete
unresolved question remains; no credit for oscillating predictions. After
four committed attempts without new verified evidence or measurable
progress (once windows full), suspend for 64 ticks; track censored outcomes
separately but charge attempt budget to prevent rejection loops. Reprobe
one only on new permitted evidence or bounded cooldown; repeated lack of
gain extends cooldown up to 256 ticks, saturating. Eviction cannot reset
global probe/action quotas. For stationary noisy patterns, use no gain
despite persistent large error; false learning from chance remains possible,
test across independent streams and matched contexts. Unlearnability cannot
be proven from finite samples. No entropy/KL claim for heuristic score.

Initial numerical caps and ratios are conservative engineering hypotheses,
not established defaults; predeclare development-only sensitivity (P only,
U only, N only, no novelty, no progress, no suppression; budgets 1/2/4
actions per 16 ticks; windows 4/8/16 if within cap or versioned experiment).
Choose/freeze one configuration before QA-held-out evaluation; report
negative outcomes and no retuning on held-out. Predictor labels and
progress computation must be independently reconstructible.

## 5. Arbitration and deterministic lifecycle

ICCC-1 initially isolated, not a World mode. Common state owned by each
participating cognitive entity; no shared mutable model. Propose separately
from actual existing base decision. Default-disabled branch delegates
exactly: no state, RNG, event, action, snapshot or feedback changes.
Observe once per allowed boundary (including rest), reconcile exactly one
previous actual ticket with next eligible observation, then generate
bounded candidate list. Proposal function pure; next-state publication
separate. No speculative success or relief. Plan every individual before
execution, stable-ID order; only actual selected request executes once.
On success/rejection/forced rest, bind actual outcome to pending ticket;
next observation supplies evidence when predicate actually observable.
No second action, double observation, duplicated feedback or fabricated
success. Active investigation interrupted immediately by vital needs,
mandatory rest, valid delivery, active survival commitment/search/reacquisition
or physical/route infeasibility. Recheck safe eligibility each tick. In
ICCC-1 only replace optional base explore when no protected commitment
exists, no raw biological urgency >= existing .55 recovery benchmark,
no mandatory rest, no requestable survival or delivery opportunity, and
approved own headroom. The .55 is a conservative additional veto, not a
physiological threshold; Biology/Architecture must approve any headroom
contract. If unavailable, no active curiosity in integrated agent. No
override of blocked survival merely because no path exists. Base rest,
gather, return, consumption and unknown survival search always win.
A no-op candidate delegates. Curiosity cannot alter urgency or reserve
physical energy beyond normal action rules.

Critical adapter blocker: existing search-recovery pending/discovery state
describes its own selected action. Never publish an unexecuted baseline
proposal state or call its feedback with a mismatched action. Stage 1 pure
local predictor and synthetic observation/actual-outcome fixtures first;
then isolated matched controller only where an approved adapter can
reconstruct the actual chosen ordinary explore request and compatible
state. If no such contract, keep curiosity shadow-only and request
Architecture/World approval for a separate adapter plan; no silent
mutation of baseline or new executor. Shadow predictions are not evidence
of autonomous selection. Passive updates from genuine survival actions are
permitted only as separately labeled observations. Disabled parity checks
include legacy RNG and digest. Future World integration needs explicit
actual-outcome identity, staged publication, snapshot and fail-stop hooks.

If physical action commits then later evidence update/publication fails,
preserve physical committed prefix, latch according to World rules, never
repeat physical action or pretend full tick completed. Cognitive update
validates before publish; invalid standalone inputs leave prior state
unchanged. Pending action record distinguishes committed awaiting
observation from unresolved request. No claims of atomic rollback of
physical actions or full World restore. QA must inject failure between
each boundary and independently reconstruct prefixes.

## 6. Resource and serialization budgets

Proposed initial per-owner hard caps: 32 topic slots, 64 retained evidence
stamps, 64 saturating regional counters, 8 candidate slots, 1 active
investigation, 1 pending ticket, max 4 outcomes/topic and 2x8 loss samples.
At most 2 curiosity-selected attempts (including rejected) per fixed
16 logical ticks, one cold-start probe, max 4 attempts per investigation,
expiry <=32 ticks. Fixed epochs can permit boundary bursts; additionally
require >=4 ticks between curiosity attempts. These are time/action
constraints, not energy grants. Cursor over at most 64 permitted input
records per tick; deterministic canonical incremental selection, no
unbounded sorting or copying; if source snapshot exceeds approved input
contract, delegate and record budget exhaustion. No global map search.
For candidate path checks reuse single bounded local graph traversal
(max 64 nodes and 256 edge examinations per tick across all candidates),
no repeated BFS per candidate; exhaustion yields no new request, not
unreachability. State memory O(32*16 +64), work bounded per owner independent
of world size, total O(number of participating entities). Cap serialized
UTF-8 canonical snapshot at 32 KiB/owner initially; 1000 owners at cap
~31.25 MiB serialized state alone, not runtime heap. Target <=8 KiB median
for ordinary cases; measure actual, not assume. Cap per-owner diagnostic
retention 64 records, no full history per tick in production. In isolated
tests evaluator may retain full chronology outside policy; production
history needs Performance/QA approval, never truncate authoritative
physical history to meet curiosity budget. Reject or defer work before
exceeding budget; no wall-clock-driven decisions.

Eviction: expired resolved topics first, then oldest evidence time, stable
key; protect active/pending refs, if all protected defer admission. Evict
with explicit tombstone/summary status where supported, never claim
knowledge retained; bounded evidence ring may not contain historical
payloads, so active/pending records embed bounded evidence needed for
replay, older evidence references are unresolved after eviction unless
independently archived. No hidden exact seen set. Evidence stamps unique,
canonical order; no locale ordering, Date, Math.random or floating
tie instability. Use safe integers, saturating counters, reject NaN,
infinite, negative, invalid enum, unsafe tick, foreign owner/world,
future evidence, duplicate key, inconsistent ring/count/window, dangling
active refs and invalid pending chronology. Snapshot version and immutable
config digest plus owner scope. Restore strict schema, no unknown future
version fallback, detached immutable state; copy/validate before publish.
Round-trip canonical bytes and hash, compare uninterrupted vs restore at
every relevant boundary including pending, interruption, expiry and
eviction. Seeded random baseline stream is test-only, separate from World
RNG, reproducible and logged. No arbitrary host APIs, filesystem, network,
LLMs, shell, dynamic code or player input interpreted as instructions;
import allowlist/static dependency tests and instrumented denied capabilities.
Data boundary alone is not a security sandbox; later multiplayer untrusted
input validation and runtime isolation require separate review.

## 7. Implementation sequence (all deferred)

1. Approval + recheck verified main CI/current main, PR #90 contract acceptance, verify exact
   tree and unchanged historical diagnostics. Preregister validation and
   freeze QA seeds independently. Recover survival/reacquisition work in
   parallel planning; do not fork its authority.
2. Isolated src/sim/agents/curiosity/types.ts, state.ts, evidence.ts:
   strict schema, bounded retention, pure canonical snapshot/restore,
   owner/provenance, semantic dedup; tests/curiosity-state.test.mjs.
3. predictor.ts and candidates.ts: tiny count model, prequential windows,
   local questions, legal bounded navigation candidate contract, no world
   mutation; tests/curiosity-prediction.test.mjs and curiosity-candidates.test.mjs.
4. policy.ts and feedback.ts: pure ranking, budgets, interruption and
   matched outcome reconciliation; tests/curiosity-policy.test.mjs and
   curiosity-replay.test.mjs. Initially test-only controller with permitted
   inputs. No changes to existing policy files until adapter contract
   separately approved. No new World option, frontend, executor, chemistry.
5. tests/curiosity-experiment.test.mjs and observer-only diagnostics;
   matched experiments, ablations, memory/CPU profile, exact digests and
   adverse cases documented. Independent QA acceptance of ICCC-1 before
   requesting ICCC-2 opt-in integration. Names proposed, not existing files.
6. ICCC-2 only under later approval: verify full authoritative scheduler,
   disabled parity, snapshots/failure prefixes, actual positive investigation,
   existing maintenance/thermal/turnover/solvent and survival gates. No
   default activation until separate architecture approval.

## 8. Preregistered validation matrix (proposed; no results yet)

Matched observation/action opportunity, initial conditions, capabilities,
seeds and duration. Compare B0 unchanged base R (actual World search recovery)
and isolated M/L/L72 survival regression controls, B1 random feasible
investigations with identical eligibility, action and probe quotas (separate
seed stream), B2 novelty-only, B3 raw prediction-error comparator in safe
isolated fixtures only, B4 support-only, C proposed combined, C ablations.
Report offered vs actually consumed budget; compare equal attempted-action
prefixes and full horizons, not artificially force actions when unsafe.
Fixed scripted evaluator streams for predictor tests are not agent rewards.
For autonomous experiments no privileged truth enters candidate. A
shadow-only comparator is not an autonomous positive result.

| Workload | Development/known regression | Expected discriminating evidence |
|---|---|---|
| Learnable stationary patterns, repeatable local movement outcome | seeded 42,7 | positive held-out Brier improvement vs uniform/last/frequency as applicable, actual outcome tickets, signed progress then disengagement |
| Already mastered/static observations, repeated exact evidence, retention churn | 42,31415 | no repeated discovery; bounded attempts after resolution/eviction; no XP |
| Unlearnable independently randomized label; misleading alternating/noisy stimulus; aliasing | 7,99 | raw error remains high but candidate allocation declines; chance improvement not robust; no fabricated facts |
| Changed previously learnable rule / contradiction; occlusion and stale location | 42,12345 | reopen from actual evidence; preserve temporal provenance; no missing=absent |
| Reachable frontier and remembered source; blocked/evicted/disconnected route | 31415,8080,73 | independently verified new sight/reacquisition; no hidden map; no route proof from budget exhaustion |
| Food-only/water-only, near both, separated/reversed, distant both | 42,7,31415,8080,73,1777,27183 | old survival matrices and matched 200/600/1000 as configured; no urgent curiosity steals; individual gaps, repeated acquisition, condition, delivery |
| Finite/zero stock vs filled own capacity with positive stock; contested source, rest and cooldown | 42,7 | independent positive scarcity AND capacity controls; rejection classification, no fabricated relief |
| Actual authorized World turnover/solvent, thermal/maintenance, disabled mode | existing fixtures | ICCC-2 only; physical balances, actual receipts, stable all-plan/execute order and committed prefix |
| Identity/replay/corruption/injection | fixed adversarial fixtures | cross-owner/world denied; exact snapshot/digest; single feedback, no access to host or privileged data |
| Scale/retention stress | 14/100/1000 owners, 200/600/1000 ticks | deterministic bounds, actual heap/bytes/time and per-tick work; worst and p95, separate diagnostics |

QA to reserve fresh seeds and layout permutations after design freeze,
precommit seed manifest digest before tuning; no previous seeds called
held-out. Suggested minimum 10 fresh seeds per major layout family, 3
independent noise streams per seed, development and holdout separated,
200/600/1000 horizons where applicable, report all seeds including zero
eligible actions and negative results. Use paired deltas, distributions,
worst individual and bootstrap intervals descriptive only (fixed evaluator
seed), no treating cumulative checkpoints or same-world agents as independent
replicates. No thresholds tuned on holdout. Explicit survival headroom may
result in no eligible action; report and use separately resource-rich,
low-urgency opportunities for positive tests, never relax gate to show success.

Primary proposed ICCC-1 acceptance criteria, subject to Architecture approval:
(1) at least one actual autonomous curiosity-selected legal movement with
independent subsequent useful local evidence in each of two resource-rich
development layouts and two held-out layouts, not a scripted target;
(2) on learnable task controlled evaluation, held-out prediction loss lower
than uniform and frequency baseline where context genuinely predictive,
and lower than novelty/random matched-budget in useful information per
attempt on at least a majority of fresh learnable seeds; report ties and
effect sizes, no generalization beyond cases; require no increase in
false verified discoveries (zero tolerance);
(3) mastered/repetitive task no active attempt after resolved absent changed
evidence; in unlearnable/noisy fixture <=25% of curiosity attempts allocated
to persistent noise after warm-up (if no learnable alternative, abstain);
compare full allocations with raw error/random. This is an engineering
target, not scientifically derived threshold; no universal noise immunity;
(4) zero protected action overrides, zero authoritative conservation,
provenance or deterministic violations, exact disabled parity; on paired
survival suites no decrease in both-consumer count, no additional
zero-condition individual, no worsening worst individual's longest
positive-relief gap or minimum condition and no delivery regression at
any configured horizon for adoption. Report any failure rather than
averaging it away; isolate candidate if failed. This strict adoption gate
may be difficult; no waiver without Architecture review.
(5) all hard caps respected, no unbounded per-owner work, actual profiling
and explicit performance review; measure per-owner p50/p95 bytes,
snapshot/restore cost, wall/CPU time with fixed workload (diagnostic only),
no numerical runtime performance promise until measured.
(6) unchanged old diagnostic rows and actual final CI test totals, both
syntax gates/typecheck/build, independent audit. Phase 1 cannot claim
World authority integration or sustainable survival.

Metrics: proposed/eligible/selected/attempted/committed/interrupted/
censored/verified/resolved investigations; new independently verified
facts per attempt and per modeled time, unique coverage (observer-only),
rechecks and redundant visits; prediction loss/calibration by class and
support, signed progress, false discoveries, unresolved duration,
noise allocation, memory eviction, costs; food/water actual receipts,
positive relief gaps (initial/trailing included), repeated both individuals,
minimum/mean condition, need-specific scarcity/capacity/route/rest/
arbitration categories, cargo/full ticks, delivery, rejected actions.
Record physical mass/energy and sequences through existing auditors,
not curiosity predictions. Any claim of useful learning requires actual
performance improvement on disjoint observations, not only novelty or
question counts. No cognition claim from scores alone.

## 9. Cross-specialist contracts and independent QA

| Owner | Required contract / gate |
|---|---|
| World Systems | Detached permitted projections and action outcome identities; all-agent planning and stable execution; actual request feedback adapter, pending ticket lifecycle, fail-stop prefix; later opt-in lifecycle only. No new world authority in ICCC-1. |
| Biology | Own needs and genuine headroom/capacity/energy/rest interface, immediate veto and interruption; distinguish scarcity/capacity and missing digestion; no curiosity physiology or unvalidated metabolic assumptions. |
| Performance | Canonical bounded state and snapshot accounting; CPU/heap/serialization measures, retention and future history references; no wall-clock policy, no physical history loss. |
| QA | Independent reference predictor and evidence ledger from actual inputs/outcomes, no production score as oracle; verify all thresholds, fresh seed manifest, matched baseline controls, conservation, exact replay, invalid input and intentional fault/rejection vs unexpected assertion; old matrix parity. |
| Architecture V3 | Approve numerical engineering caps, separate adapter boundary, survival non-regression protocol and stage advancement; owns merge and activation. |
| Physics/Chemistry | Any future physical inquiry uses existing authority/eligibility only; no invented laws or destructive experiment requests in ICCC-1. |
| Game/Multiplayer | Later present observed investigations and outcomes; no UI or player bypass, no omniscient knowledge disclosure to entities. |

QA adversarial checks: clone owner IDs across world scopes, duplicate and
out-of-order observation, forged ticket/receipt, mismatched endpoint,
forced-rest replacement, occluded absence, stale contradiction, count
saturation, full protected slots, alternating churn, invalid restore,
snapshot roundtrip, disabled mode with same RNG, shuffled input collection
order, transaction rejection and observer exception after commit, denied
host/network imports. Test positive cases too: actual legal action,
actual observation, actual improvement, actual scarcity and own-capacity
blocking. Keep independent oracle privileged data detached from policy.
Record exact reviewed SHA, test logs and every failure; no merge by specialist.

## 10. Staged collective direction (not active)

ICCC-3: bounded local world-mediated messages carrying sender/receiver,
logical tick, typed claim/question, provenance/evidence reference,
confidence representation, expiry and counterclaim/retraction. No free-form
executable instructions. Receiver updates own uncertain hypothesis, not
authoritative fact. Test incorrect reports, dependent evidence and
communication costs, receiver intervention/ablation, no global shared
memory. ICCC-4: complementary observations, local question allocation and
distributed belief revision only via actual communication; compare equal
resource/time budget isolated vs communicating groups, shuffled/silent
channels, disagreement and robustness, measurable reduction of duplicated
work and increased verified knowledge. No consensus=truth; no collective
controller automatically born. ICCC-5: embodied self-model from own
actuation/sensation, learning about capability constraints and transfer
to novel tasks, then developmental curricula and collective identity
hypotheses only when evidence supports them. Existential questions about
their own simulated environment must be generated from internal
observations and permitted evidence, never host systems, internet or
prewritten conclusions. No promise of consciousness or higher-order
intelligence. No external-system access in any stage. Every stage
requires separately approved research/implementation and independent QA.

## 11. Decisions and blockers for approval

Proposed separate capability, categorical count predictor, strict spare
exploration gate, fixed engineering budgets and signed progress are
design choices requiring review, not founder-specified coefficients.
Need Architecture decision on predictor/context family, numeric caps,
safety gates and QA holdout protocol. Need World adapter contract to
avoid stale baseline pending state, Biology own headroom, Performance
cost review, QA independent capacity positive control. Main post-merge CI is now independently verified 717/717; reverify the
current baseline before implementation. PR #90 remains pending; reconcile final directive
before coding. Existing survival/reacquisition obligations remain open.
This research does not replicate publications, implement algorithms,
measure GAIA learning, or establish consciousness. No merge, no activation.
