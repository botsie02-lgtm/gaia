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
Reviewed #91 head 29f9269f4821ebd8bf338c229f8d1f9208a953c7: actual PR CI
47970381817 job 147154665360 and push CI 47970334419 job 147154510985 each
717/717, zero failed/skipped/cancelled, both syntax gates, typecheck, build.
All 42 GAIA_MIXED, 74 non-timing GAIA_RELIABILITY, 72 GAIA_LONG records
match current main byte-for-byte in both jobs. PR #90 remains draft/unmerged.
This branch is based on merged main, not #90;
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

## 4. Exact proposed ICCC-1 predictor and evidence contract (Sprint 014)

This supersedes the preliminary examples in the original review. It is a
proposed frozen v1 experiment contract, not implementation approval.

### Vocabulary, labels and provenance

Only two learned categorical families initially, fixed enum order:

| Family | Context key (only locally known inputs) | Outcome enum |
|---|---|---|
| source-recheck | family, source kind (food/water), stable source ID, last positively observed tile, registered profile/dose in canonical grid units | 0 = same eligible ID at checked tile with at least one registered dose; 1 = same eligible ID at checked tile with less than one dose; 2 = ID not at checked tile while tile positively visible |
| local-move | family, observed origin terrain enum, known destination terrain enum, cardinal direction | 0 = actual matching move committed; 1 = actual matching move request rejected by existing executor |

Source label 2 says only "not at this visible location at this tick", never
destroyed or depleted; if same ID is visible elsewhere record separate positive
location evidence. A visible ID with changed eligibility/profile is contradictory
evidence; censor that prediction and reopen only with new permitted contract.
A source label requires a completed local investigation arrival plus immediately
following accepted observation covering the target; no label from mere proposal,
movement alone, stale memory, occlusion, skipped observation or absent list when
the projection did not include that source kind. Match owner, world scope,
action ID/sequence, planned tick, actual request, actual endpoint, expected next
observation tick and origin evidence. Move label 1 requires matching actual
executor rejection, not forced rest, substituted action, observer assertion,
malformed ticket or missing feedback. Censor interruption, replacement, skipped
tick and mismatched/invalid input; invalid input rejects without mutation.
A frontier or terrain-check may resolve a concrete visibility question from
subsequent actual observation, but has no predictive label in v1. No arbitrary
target IDs; candidate source key must derive from current/retained own evidence.
No global stock, hidden coordinates, or prediction of undisclosed biology.
Separate observation, derived typed proposition, prediction ticket, actual
outcome, and question-resolution records. Immutable full tuple identity
(world, owner, tick, origin kind, canonical source index or request sequence,
typed target, typed value); no lossy hash used as authoritative identity.
Two different samples may have identical semantic value; accept at most one
label per matched ticket, and repeated identical fact refreshes recency but
is not another discovery. Newer contradictory local observation supersedes
old current assertion without rewriting earlier evidence. A bounded ring
cannot prove lifelong novelty; evicted is unknown. QA separately retains
exact observer history outside policy. No discoveries from decay, duplicate
receipts, or a successful move without verified subsequent information.

### Exact arithmetic (integer only)

Use safe integer Number arithmetic, reject negative, unsafe/noninteger or
unknown values, no bitwise overflow, no floating comparisons. Q=1024.
Each context has K=3 or 2 counters in enum order, initially zero.
n=sum(c); invariant 0<=n<=4096, each counter <=4096. Before outcome, set
d=n+K, a_i=Q*(c_i+1), q_i=floor(a_i/d), r_i=a_i mod d; distribute
Q-sum(q) units to descending r_i, tie ascending enum. Thus q sums exactly Q.
Store q in immutable ticket, never recompute from post-outcome counts.
For a valid label y, compute B=sum((q_i-Q*I(i=y))^2), integer in [0,2Q^2].
Store loss L=floor((B+Q)/(2Q)), i.e. normalized Brier loss times Q rounded
nearest half up, in [0,Q]. Update counters only after loss measurement:
if pre-increment n==4096, replace every c_i by floor(c_i/2), then increment
label count. No other decay; count halving does not award progress, novelty
or question resolution. Keep 16 chronological losses per context in FIFO
(two disjoint contiguous windows of 8); until full, progress unavailable.
Let signed numerator delta=sum(old8)-sum(recent8) in [-8192,8192].
Signed progress = delta/(8Q), for reporting; retain delta exactly including
negative values. Arbitration contribution Pq=max(0,delta) (units 1/(8Q));
negative delta is deterioration, not positive learning or absolute reward.
Support proxy Uq=floor(Q/(1+n)) using current post-update count; n may fall
on saturation, explicitly not evidence of improved knowledge. Nq=Q only
for bounded unresolved/unfamiliar predicate with current supporting evidence,
otherwise 0 (unknown due to eviction alone is insufficient). For feasible
candidate with integer known path length D in [0,63], rank rational
score numerator = Pq+2*Uq+Nq, denominator=8Q*(1+D); compare integer
cross-products, stable canonical numeric/enum key ties. For nonpredictive
frontier/terrain Pq=0. All products < 2^53; no locale sorting. This is exactly
the original P+U/4+N/8 form without float rounding. Saturating metric counters
max 2^31-1, overflow does not alter decisions; reject tick+expiry/cooldown
or sequence overflow before publishing. No score contributes to survival
utility, XP, energy, matter, skill or relief. Predictive support/dispersion
is not information gain; count-based uncertainty proxy is not calibrated
confidence and noise may be irreducible.

Worked oracle vectors: K=3,c=[0,0,0] yields q=[342,341,341].
K=2,c=[2,0] yields q=[768,256]; y=1 yields B=1179648 and L=576;
delta=-1024 with full windows gives signed -0.125 and Pq=0.
c=[4095,1] predicts from unhalved counts then on label 1 becomes [2047,1].
Verify independent reference with rational/integer arithmetic, include
ties, zeros, negative progress, saturation, invalid ticket and replay.
No update on censored outcomes, but selected attempt consumes budget.

### Suppression, ablation and evaluation

Only genuinely unresolved topics eligible. Four selected attempts with no
new verified semantic evidence and no positive delta after full windows
cause suspension (cold-start missing delta does not count as progress).
At most four attempts/active investigation; expiry 32 ticks. Cooldown 64
ticks, doubles on repeated failed recheck to 128/256 max; only one recheck
per cooldown or actual contradictory evidence, still subject to global
quotas. A positive delta alone is not a verified discovery; noisy sample
fluctuations can produce positive delta, so independent negative controls
and held-out evaluation are mandatory. Mastered topics stay closed except
new verified change or explicitly scheduled bounded recheck. Suppression
and ticket state preserved across restore; eviction cannot reset global
action/probe quotas. Never infer permanent unlearnability.

Default W=8, B=2 actions per fixed 16 ticks, 1 cold-start probe, >=4 ticks
between selected attempts, one active and one pending. Development-only
ablations W=4 or 8 (store <=16 samples; versioned config; delta denominator
W*Q and rational numerator W*Q*S = max(0,delta)+W*Uq/4+W*Nq/8; for W=4
multiply numerator/denominator by 2 to keep integers), B=1 or 2,
P-only/support-only/novelty-only/no-P/no-N and suppression-off within all
hard caps. Do not test 16-sample windows or 4 attempts per 16 under v1:
these exceed storage/action limits. Any expanded envelope requires separate
Architecture/Performance approval and distinct version. Freeze one v1 config
before hidden QA seeds, no adaptation on holdout. Compare context-conditioned
predictor to pooled frequency, uniform and last-observed controls; same-context
frequency is mathematically identical to this predictor, a parity oracle,
not an expected superiority target. Report held-out Brier using a frozen
training model and disjoint evaluation sequences; separate online prequential
progress from out-of-sample improvement. No general learning claim from
training loss alone.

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
exists, no raw biological arbitration urgency >= existing .55 recovery benchmark,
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
investigation, 1 pending ticket, max 3 outcomes/topic and 2x8 loss samples.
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
than uniform and pooled frequency baseline where context genuinely predictive,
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


## 12. Sprint 014 contract reconciliation and sign-off requests

Reviewed permanent directive blob 62340cae2dab18fcf8f2fb13e0dc9d32be258f28
at #90 head 820b9ad65f3d011fea42314eb398287ab71931c7. Sections 3–6 and
the exact predictor above implement the proposed individual ownership,
permitted evidence, distinct proposal/selection/outcome, survival veto,
bounded deterministic state, provenance and no host access requirements
as design constraints only. Sections 7–10 map to staged gates and independent
acceptance. No change to permanent direction or duplication of #90 files;
#90 review/merge and any changed directive must be reconciled before ICCC-1.
The following are explicit requests to specialists for review, not claimed
agreements. Record written responses and exact reviewed SHAs in #91 before
Architecture authorises implementation.

World Systems: propose a pure two-phase adapter: observe and derive base
evaluations without committing action-specific state; select exactly one
request; construct existing pending adaptive {goal,kind,targetId,sequence,
search}, recovery {to,survey,returning}, and discovery state from THAT
request only. Curiosity can only replace optional ordinary explore move;
no survival/search/return/collection/rest override. Preserve old survey
counters/commitment semantics as approved, no false survey credit or
unexecuted discovery target. Bind owner/world, tick, canonical request ID
and expected endpoint; actual forced rest/rejection reconciles through
existing feedback once, curiosity ticket censored or labeled as appropriate.
All-individual pre-action plans, stable-ID actual execution, turnover,
provisioning, biology, feedback and completion/maintenance order unchanged.
If adapter cannot meet unchanged-policy equivalence, shadow-only; no
implementation on World without separately approved contract. Need exact
selected-action validation, publication and fail-stop prefix review.

Biology: supply detached own-only eligibility projection derived from
actual physiology/config/physical capacity and current legal action costs;
no new biological model or artificial reserve. Propose conservative veto
of any raw food/water/rest urgency >=.55, mandatory rest, requestable
survival or existing survival commitment, pending valid return/delivery,
or unknown/insufficient headroom. Veto is additional and cannot override
existing physiology; .55 is experimental policy threshold not physiological
fact. Define headroom in actual units and authoritative source; if not
supported, no active curiosity. No hypothetical nourishment/energy.
Re-evaluate before selection; executor retains final authority. Require
positive capacity fixture with remaining stock and actual filled compartment,
plus separate scarcity and turnover cases.

Performance: review exact hard bounds in section 6, 64 combined input
record inspections (no pre-copy/traversal of unbounded input), 64 graph
nodes/256 edges total, eight candidates, 32 topics/64 stamps/64 counters,
two actions/16 ticks, 32 KiB canonical UTF-8 serialized cap including all
pending records. Count input work even if candidate is vetoed; canonical
bounded projection adapter must not hide unbounded scans in policy.
Fixed-size typed IDs (worldScope opaque bounded <=64 ASCII bytes, numeric
safe integers; no arbitrary text), deterministic key order; measure bytes,
heap, CPU and restore at 14/100/1000 owners; profiling only diagnostic,
never wall clock arbitration. Separate archive retention from cognitive
bounded state; don't erase physical history. Need cap and cost approval,
no memory/latency benefit claim.

QA: independently calculate the exact integer oracle and signed vs clipped
progress; test mismatched tickets, temporal/semantic duplicates, censoring,
occluded absence, source relocation, saturation, negative progress,
mastered/noisy/aliased/change tasks, exhausted quotas and eviction/replay.
Commit hash of independently reserved fresh seed/layout/noise manifest
before tuning, retain manifest outside specialist policy and reveal only
after freeze; compare same-context frequency parity, pooled baseline,
random/novelty/error/support ablations with same safe quotas. Require
positive verified actual autonomous evidence, no false discoveries, strict
protected-action and physical parity. Independent saturated own capacity
positive control with actual receipt and remaining stock (not scarcity).
Reconstruct failure prefixes from actual requests/receipts, never use
production scores as oracle. No test or QA acceptance claimed yet.

Survival follow-up belongs only to separate feat/resource-reacquisition-reliability
branch, no previous M/L/L72 activation or ICCC state. Historical evidence
already shows never-seen vs seen-but-no-positive-relief; prior firstSight
alone cannot identify stale/evicted memory. New observer-only classification
must independently distinguish visible, stale, absent, evicted, unknown,
known-graph disconnected, own capacity, stock, rest and arbitration.
No claim of causality from these labels. No cross-branch production changes.

Approval request: review exact v1 design and specialist contract responses,
then approve only isolated ICCC-1 implementation if satisfactory. New
documentation head has its own CI gate; prior 717 pass is not transferred.

### Cross-specialist review — exact Sprint 014 heads

World Systems [#94](https://github.com/botsie02-lgtm/gaia/pull/94) at
ef162eb88fb50ecf2f425e22a992d21f022cdede, section 4 of
UNIFIED_WORLD_PROGRESSION_CONTRACTS, independently inspected.
Intelligence concurs with proposed observation-fact / selection-side-effect
split, conditional ordinary-explore substitution, unchanged goal explore,
target/sequence null, search=false, survey=null, returning=false,
no altered discovery target. Existing commitment and previous true survey
reconciliation preserved. The narrow test-only endpoint-rebinding fixture
is not a generic finalizer or live authority. Do not publish a modified
arbitrary recovery snapshot. Source-recheck ticket is issued only for the
last planned local move whose subsequent visibility predicate is expected;
earlier path steps can be movement predictions, not source labels. Actual
matched rejection is a local-move label, but censors source/visibility
prediction; forced rest censors both. A direct executor experiment is not
a live World integration. No selection late-replacement after dispatch.
Request World response on exact action identity and unchanged-selection
finalizer equality and prefix publication. Still pending approval.

Biology [#93](https://github.com/botsie02-lgtm/gaia/pull/93) at
cc9e5614a6a1772779ecff2cc07704b4e2aedabc, investigation-headroom.ts and
UNIFIED_DIGESTIVE_BIOLOGICAL_CONTRACT, independently inspected.
Accept proposed conservative read-only necessary veto, not authorization:
requires actual paired consumption/inventory, provisioning AND turnover
registrations, current matching interval cursors, exact body water floor,
explicit scenario condition floor/duration cap, full-intensity detached
one-interval physiology and turnover projection. Distinguish raw normalized
hunger/thirst/fatigue from weighted motivation utility: both this stricter
Biology ceiling min(.55, configured threshold) on current/projected raw
need and existing Intelligence arbitration veto apply. Do not confuse either
with measured joules or physical energy. Biology receives privileged own
authority in trusted adapter only; curiosity receives detached eligibility
and tick/request-bound own data, not inventory/consumption. Unsupported
registrations or unknown facts fail closed (including controlled exception
at boundary; unexpected failure must not be misreported as mere veto).
No default body/condition/duration thresholds; fixture values not defaults.
Require freshness binding to actual owner/tick/physiology/config/cursors,
not revision alone. Need actual next-stage provisioning reserve recheck
before integration; Biology projection intentionally omits provisioning.
No active ICCC in legacy/no-turnover/no-provisioning mode; isolated synthetic
predictor fixtures remain non-authoritative and positive active experiments
must use approved real headroom before claiming eligibility. Request Biology
review of this interpretation and positive available-stock capacity fixture
on separate survival #96. No sign-off or CI result inferred from draft.

QA branch feat/unified-transaction-and-curiosity-audit-foundations exists;
at inspection compared identical to current main; no independent new
audit result yet. Performance and QA sign-off requests remain in section
12 and PR conversation; no completed response asserted. Preserve separate
seed manifest secrecy, exact integer reference and real positive/negative
controls. No dependency on unmerged #93/#94 code. Both require Architecture
acceptance and independently verified exact-head CI before any use.


## 13. Sprint 014 final Architecture disposition and contract freeze

Architecture V3 approves categorical predictor, exact integer probability/loss,
signed progress and nonnegative arbitration contribution, and hard research
caps. Approval of these design choices does not authorize ICCC-1 implementation,
integration, default activation or expanded envelopes. Section 13 supersedes
historical pending wording in sections 1, 11 and 12.

Permanent #90 merged at main 73b3aca006c590f2da9afc598be0afe2d7ff6c12.
Actual [main CI 47979471880](https://github.com/botsie02-lgtm/gaia/actions/runs/47979471880),
job 147184973615: 717/717, zero failures/skips/cancellations, build and gates
successful. Directive blob unchanged (62340cae2dab18fcf8f2fb13e0dc9d32be258f28);
only architecture/roadmap/directive docs differ from old main. Reviewed #91
head 025602ce766a540526f799061218cc18b988bcf2 actual PR CI 47972786312,
job 147162755092: 717/717 zero failures/skips/cancellations, both syntax
gates, typecheck and build. New documentation head requires separate CI.
No source or test changes; no branch merge by Intelligence. Recheck current
main and exact combined tree before any future implementation.

### World actual-request interface — proposed final normative boundary

World #94 ef162eb88fb50ecf2f425e22a992d21f022cdede and written response
(comment 7503760043) agree on one observation/reconciliation, pure selection,
then finalization of actual request. No generic finalizer yet implemented.
Intelligence fixes the intended interface contract, subject to final World
and Architecture review:

- Input: single immutable already-authorized observation/memory pair, own
  capability/physiology and existing recovery/discovery state at a completed
  boundary; detached current action eligibility. Reconcile prior genuine
  survey/source/commitment facts exactly once independently of selection.
- Proposal: existing policy result and separately bounded curiosity proposal;
  cannot publish either nextState, take a second observation or execute.
  Disabled path must be byte-for-byte equivalent to baseline; unchanged
  selection finalizer must produce identical actual decision, commitment,
  adaptive/recovery/discovery and feedback states, including ordinary rejected
  or forced-rest outcomes, not just equivalent score or endpoint.
- Select only a legal alternative ordinary-explore cardinal move if baseline
  selected ordinary explore move, no mandatory rest, active survival/search/
  reacquisition, requestable survival, valid return/delivery, collection or
  protected commitment, both raw and weighted urgency vetoes clear and fresh
  Biology eligibility passes. No idle/rest/harvest/feed/drink/return override.
  No second attempt when vetoed; delegate baseline without curiosity attempt.
- Finalize once from the reconciled facts and actual selected action, keeping
  explore goal, null target/sequence, search=false, survey=null, returning=false,
  unchanged baseline observation-derived discovery target. Preserve previous
  real survey reconciliation and existing commitment accounting. No arbitrary
  patching of another proposal's pending state; if exact reconstruction is
  not demonstrated, shadow-only. Identity tuple = worldScope, ownerId,
  logicalTick, per-owner selected-request sequence (safe monotone integer),
  actual request enum and canonical action payload (move origin and endpoint);
  investigation sequence and immutable origin evidence attached separately.
  A move request identity is not a physical transaction identity. Actual
  feed/drink retain existing target/profile/sequence/receipt identifiers.
- World owns stable all-individual plan-finalize then execution order, actual
  dispatch and executor receipt, outcome kind/status/reason and actual position.
  No late substitution, re-dispatch, fabricated idle or second executor.
  Actual feedback matches original request identity even on rejection or
  forced rest. Rejected movement with matching real executor rejection is
  local-move label 1; it is not a movement outcome success, and source/
  visibility ticket is censored. Forced rest/replacement is censored for both.
  Local move label 0 needs committed exact endpoint. A source recheck
  uses one valid arrival ticket and next logical observation at actual
  checked location; require included source kind and visible tile. No
  source label if movement fails, next observation skipped or occluded.
  Mismatched/foreign/future/duplicate input rejects or explicit censor as
  specified, no fabricated learning. Consumed ticket cannot be used again.
- Feedback publication retains actual original request, exact committed
  receipt/endpoint and phase marker before any later cognitive processing.
  If later stage fails, World fail-stop retains physical committed prefix
  and actual exception; no rollback fiction, no replay of committed action,
  no fabricated completed tick. Standalone cognitive snapshot restore
  permits pending/awaiting observation without reexecution; does not imply
  full World restore. World owns trusted boundary and lifecycle integration.

ICCC-1 starts with isolated predictor/evidence/state experiments; no live
adapter changes or active override until separate approval and tested parity.
Actual World autonomous curiosity acceptance remains ICCC-2. The prior
test-only narrow adapter is evidence of feasibility, not authority or a
generic validated finalizer.

### Biology headroom — actual own-authority veto

Biology #93 cc9e5614a6a1772779ecff2cc07704b4e2aedabc and written response
7503746282 agree on paired inventory/consumption, actual/projected raw
normalized needs and floor checks, existing action feasibility and
normal action budget, registered turnover and provisioning. Adopt the
following necessary design boundary, not permission to run an action:

Trusted privileged adapter supplies only detached immutable owner/world,
tick, selection-request identity, current physiology/config identity,
inventory/consumption identity and revision, completed turnover/provisioning
cursors, actual current action feasibility, ordinary action budget and
modeled interval, and eligibility/blocker codes. Cognition receives no
inventory/consumption handles or privileged other-owner data. Freshness
requires matching current actual own physiology/config/cursors and request,
not merely revision. No use of stale projection, inferred stock or invented
joules. Explicit unsupported or missing prerequisite vetoes; unexpected
authority error propagates via real failure contract, not disguised veto.

Both current AND projected raw hunger/thirst/fatigue must be strictly
below min(explicit approved ceiling <=.55, configured need threshold)
and weighted urgency separately below Intelligence .55 veto; condition
strictly above explicit scenario floor; body-water actual/projected above
approved reserve inclusive of exact turnover carry and actual prospective
provisioning, aggregate retained/occupied and crystal capacity verified
without duplicate composite water. No universal reserve floor, duration,
rate, or physiological energy constant. Normal action budget is existing
mechanism, not metabolic joules. Use Biology's current-authority pure
projector for the approved interval and conservative exertion; projected
turnover and provisioning must respect their actual stage order, exact
cursors and authority; no actual commit at planning. No speculative
dissolution, food clearance, absorption, metabolic benefit or reserve
release. If projected provisioning cannot yet be assessed from supported
fresh authority, fail closed for active curiosity. After dispatch, preserve
actual physical stages and once-only biology; at next planning boundary
re-evaluate and interrupt immediately if protected. Actual executor may
reject or force rest; no late substitution. Explicitly unsupported
legacy/no-turnover/no-provisioning profiles have no active gate. Any
positive test requiring active investigation must establish approved
resource-rich real eligibility, not relax the veto or use a synthetic
boolean as authority.

#93 current implementation projects turnover but not provisioning; final
projection remains Biology-owned unresolved implementation dependency.
Do not invent the formula or claim integrated eligibility. QA independently
verifies adjacent real reserve and action outcomes, not trusting the
candidate assessment. Architecture must accept exact final #93/#94
contracts before active selection. No curiosity-induced physiological
relief, experience award or physical effects.

### Performance compact serialization research — target retained

Performance #97 2ba3198d59793d87bac2f67bb2b394f40fa796e8 actual PR
CI 47972795772 job 147162787022: 721/721. Independently reviewed
COMPOSITE_HISTORY_AND_COGNITIVE_BUDGETS.md and 18 measured standalone
synthetic workload rows. At 1000 owners/1000 ticks ordinary median
13938 bytes (p95 13939, max 14004), stress median 20414 (max 20489).
Ordinary target 8192 bytes MISSED by 5746 bytes (about 41.2% reduction
from current median required). All measured snapshots under 32768,
but this does not prove bound for full approved schema or actual policy.
Stress p95 tick 6.309ms, sampled heap 281.8MiB/RSS332MiB at final interval
are synthetic fixture costs, not ICCC-World overhead. Do not waive target.

Agree with compact versioned canonical tuple/column encoding research.
Keep readable diagnostic export separate from canonical restorable state.
Proposed research arms (not production migration): A canonical full field
JSON; B fixed enum-tagged tuples with one owner/world/config envelope and
per-record relative or absolute safe integer tick, compact field positions;
C column arrays for uniform topic counts and loss windows with explicit
lengths, and typed evidence dictionaries with collision-free canonical
integer indices local to snapshot. Optional values use explicit null/tag,
never lossy omitted field inference. A decoder must recover exactly the
same typed semantic state including evidence provenance, loss chronology,
full signed delta, quota epochs/cooldowns, saturation, request sequence,
actual receipt/endpoint, active/pending and protected references. Shared
header owner/scope may replace repeated fields only within same-owner
snapshot; preserve original owner in reconstructed state. No lossy hash
as identity, rounding, dropped evidence, arbitrary compression or hidden
second store. Use fixed schema version, config digest and canonical
field/enum order, canonical sort independent of locale; preserve temporal
sequence separately. Reject malformed/unknown versions, invalid integer,
noncanonical order, overflow, foreign scope/owner, missing or dangling
protected refs; reencode and compare exact canonical bytes. Reference
semantic state equality across encodings, each encoding exact canonical
roundtrip and identical continuation at every ticket phase. Include
max-length scope, safe-integer extremes, saturated counts and rings,
churn, protected slots, all required metadata. No compressed byte cap
substitution or physical history truncation.

8 KiB ordinary median canonical UTF-8 bytes per owner target, 32 KiB
hard cap for EVERY accepted owner snapshot, including headers, active/
pending, evidence and retained diagnostics, not just payload. 8 KiB miss
blocks recommended budget acceptance; 32 KiB hard overflow rejects
before publication. No field shedding or increased cap to achieve target.
Explicit approved encoding and restore API needed; no claim current JSON
already meets target. 32 topics, max 3 outcomes/topic (the original #97
and #98 four-outcome generic probe is a conservative envelope, not an
approved fourth label), 16 losses, 64 evidence,64 regions,8 candidates,
1 active/1 pending,2 attempts/16 ticks,1 probe,4 tick spacing,4 per
investigation/32 tick expiry. Actual input inspections <=64 across
combined permitted records, nodes<=64/edges<=256 across all candidates;
account for adapter and temporary buffers, no unbounded pre-copy or
sorting. Diagnostic archive separate; preserve all physical history and
reconstructible cognitive committed evidence outside policy only with
approved archival contracts. Profile 14/100/1000 owners at 200/600/1000
ticks, ordinary/saturated/churn/max-work and pending/restore phases,
same semantic state, disabled/shadow/active arms only when authorized,
three warmups/five fresh measured processes per arm, actual p50/p95/max
bytes and heap/RSS/CPU/GC/wall costs, publication and restore costs.
No timing-driven policy. Runtime acceptance threshold must be agreed
before blind evaluation. Requested Performance #97 compact benchmark
and QA cross-encoding oracle; no claim target achieved yet.

### QA independent evidence and blind evaluation contract

QA #98 7827617dd49558a70d60c0af99bd5580c6ccc8f1 actual PR CI
47973296529 job 147164458680: 726/726. Independently inspected
INDEPENDENT_ICCC_VALIDATION_PROTOCOL.md and scripts/qa/iccc-reference.mjs.
Reference BigInt largest-remainder Q=1024, half-up Brier and score-before-
halve count saturation at 4096, signed window delta vs clipped ranking
agree with approved v1. Same-context frequency is parity oracle, pooled
frequency is distinct comparator. Require K=2 move and K=3 source,
two 8-sample windows default; W4/B1 ablations only within caps and
development-only. QA generic K<=4 oracle not extra production label.
Extend independent oracle W4 rational ranking and tie fixtures before
evaluating ablations. Candidate choice and proposal must not receive
oracle or hidden labels. Frozen disjoint prediction evaluation and actual
selected/attempted/committed/verified evidence, no passive or fabricated
discoveries credited.

Important integration audit clarification: current fabricated reference
classifyTicket uses outcome.actual===ticket.request before testing rejected
status. Actual World ResolvedAction.kind is 'rejected' for executor
rejection, while requested remains 'move'. Define detached actual-outcome
mapping explicitly or update QA oracle to match request identity
independently of actual kind and allow actual=='rejected' only with
real matched executor rejection; test forced rest, mismatched endpoint,
censored source and genuine move rejection. Do not label a forced-rest
replacement as rejection of movement or count observer exceptions as
executor results. Existing passing fabricated reference is not proof of
this actual-world binding. Request QA reconciliation, not a defect
assertion about an unimplemented adapter.

For noisy negative control use fixed predeclared 64-tick warm-up, report
valid sample support per topic; do not indefinitely extend warm-up when
safety/budget limits prevent 16 samples. Signed progress unavailable
until 16 comparable samples; report under-supported and zero-eligible
runs separately, no learning claim or favorable exclusion. <=25% persistent
noise attempt allocation after warmup when a learnable alternative exists,
otherwise abstain; finite chance improvement is not robust learning.
Report negative controls and strict per-horizon paired survival gate
unchanged. QA must freeze definition of useful fact, metrics, scoring
thresholds, seed/layout mapping and exact candidate/config before blind
runs; no tuning on holdout. Existing public salted commitment covers
50 fresh cases, 300 distinct values, no seed disclosure. Durable restricted
custody and authorized blind runner are still blockers (private manifest
retained in QA runtime only); do not access or disclose keys/seeds.
If lost/exposed, transparently replace and recommit before tuning as
QA protocol requires; no invented recovery. No use of public CI logs
to reveal hidden seeds. Independent exact evidence/actual prefix and
compact decode semantic oracle required.

Actual capacity evidence is now positive independently: #96 PR CI
47972598131 job 147162129858, 719/719, full .125kg crystal/.5kg body
with source stock 15.875/39.5kg, rejected next requests, zero headroom,
no mutation, R blocks both weighted urgent needs. #98 actual
GAIA_QA_S014_ACTUAL_CAPACITY independently distinguishes exhausted
source, body, crystal and aggregate-only retained capacity; actual
authorized turnover frees headroom and allows 250g drink and 125g feed.
These are direct-action controlled fixtures, not autonomous inquiry.
Six #96 terminal R workloads no repeated-both, no urgent stock/capacity
classification, memory32 navigation retention vs memory128 recency
confounded; survival branch e096bccf8786cd92a029f01f4620e7be90bf3ebf
documents actual 16 checkpoints, recommend persistent reacquisition
and local route recovery in separate isolated research. Never activate
historical M/L/L72. No survival regression may be averaged away.
Separate unsupported physical digestion/metabolism from intelligence.

### Final recommendation and blockers

ICCC-0 design numerical and hard-cap disposition approved by Architecture;
recommend acceptance as documentation foundation. Final contract definitions
above align with specialist written design responses; no approval of
unfinished production adapters or exact future implementations. Need final
World selected-request parity and identity, Biology post-turnover/post-
provisioning reserve and freshness, Performance compact <=8 KiB ordinary
target and measured full schema <=32 KiB hard cap, QA actual rejection
mapping and durable blind custody. Exact new specialist heads and CI must
be reviewed once supplied. No authoritative curiosity, shared cognition,
communication, self-modeling, host/network access or experience rewards.
No ICCC-1 implementation until explicit Architecture authorization. No
specialist merge. Existing survival assignment stays separate.
