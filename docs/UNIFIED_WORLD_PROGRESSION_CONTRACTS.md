# Unified World progression contracts — Sprint 014

Status: isolated design and validation only; World Systems 3, Architecture V3.
Baseline main 0f39bbcb86194bc7749653ba2a1fc169c2fef70a, post-merge run 47969075273/job 147150237708:
717/717, zero failed/skipped/cancelled, both syntax gates, typecheck and build.
PR #89 merged World #82 and QA #88. Read AGENTS, PROJECT_BRIEF, ARCHITECTURE,
ROADMAP, WORLD_DIGESTIVE_SOLVENT_INTEGRATION, INDEPENDENT_WORLD_DIGESTIVE_SOLVENT_AUDIT,
DIGESTIVE_COMPARTMENT_PROGRESSION, BIOLOGICAL_COMPOSITE_MATTER_FOUNDATIONS,
WORLD_SEARCH_RECOVERY, ICCC #90 (820b9ad65f3d011fea42314eb398287ab71931c7)
and ICCC-0 #91 (29f9269f4821ebd8bf338c229f8d1f9208a953c7). The last two
are unmerged design references, not code dependencies. No production edits.

## 1. Present boundary and proposed extension

Current stepWorld: ready preflight, tick increment, stable-ID all-individual
observation/memory/discovery and decisions, then stable-ID action and
completeAgentTick (turnover, optional provisioning, elapsed biology,
adaptive/recovery feedback, lastOutcome). Environment, thermal, cleanup,
completedTick, optional maintenance, ready. No fine transport. Independent
QA already reconstructs real adjacent transfers and journal, actual rejected
transactions, protected maintenance, allocator exhaustion in detached fixture,
and positive autonomous workloads. These gates remain mandatory.

Proposed, NOT enabled:

    READY: pair authorities, configuration, registered IDs, prior cursors,
           time bounds, permissions, pending feedback and protected references
       |
    PLANNING: for every stable ID, observe once, memory/discovery once,
              reconcile prior ticket, baseline proposal, optional arbitration,
              finalize exactly one actual request + compatible pending state
       | all-individual barrier
    for each same ID:
       ACTION (existing executor, actual receipt/endpoint)
       -> TURNOVER (existing)
       -> PROVISIONING (existing opt-in)
       -> FORMATION ASSESSMENT (fresh post-provisioning state, no commit)
       -> [DISSOLUTION or explicit completed no-op, future authority only]
       -> REOBSERVE PHYSICAL HOLDINGS (not cognitive observation)
       -> [RESIDUAL PURE SOLVENT TRANSPORT or completed no-op, future only]
       -> BIOLOGY (exactly once using actual original activity)
       -> FEEDBACK (exactly once; then publish lastOutcome)
    end for
       -> ENVIRONMENT / THERMAL / CLEANUP
       -> completedTick after all mandatory stages
       -> optional MAINTENANCE (completed boundary, protected IDs)
       -> READY

Hydrolysis, absorption, metabolism and further reactions have NO assigned
execution slot yet. Require separately reviewed dependency and time policies.
A disabled stage has no new cursor, snapshot field, event or synthetic no-op.
Do not turn a proposed assessment into a completed interval if no authority
exists. Physical re-observation means current authoritative owner records,
not additional agent perception or memory ingestion. Existing perception
cannot see hidden internal stocks/thermal state or other owners' knowledge.

World owns fixed logical intervals [(tick-1)*durationMs,tick*durationMs],
positive exact safe integer milliseconds, stable registered identity, stage
order, actual request dispatch and completed boundary. Do not use wall clock,
reorder all agents by stage, batch skipped intervals or retry failed ticks.
The authoritative stage cursor is owned by its specialist, not a parallel
World clock. Every enabled stage must complete the same interval, including
explicit zero-transfer intervals; a rejected transaction does not advance its
cursor. The population is fixed until a separately approved lifecycle contract.

## 2. Dependencies, inventory, transaction and thermal contract

Biology owns profile eligibility, retention, combined digestive and total
molecular-water headroom, rates, elapsed biology, and competition policy.
Chemistry owns union-aware inventory representation and atomic formation
transaction; Physics owns compatible actual donor thermal endpoint, reference
and energy closure. PhysicalInventory remains one inventory/allocator/revision;
World cannot manufacture composites, consume a proposal, apply a receipt as
stock, or issue raw split/transfer to bypass specialist authority. No shadow
inventory, duplicate component IDs or external heat fixture namespace in live
World. Candidate v3 and local v2 stay quarantined. Actual owner/ID indexes,
material/phase, exact component ng, supported temperature/pressure/reference,
heat permission, combined capacity, retained water and retained food must be
validated across all readers, writers, history and restore before activation.
Pure-only consumers must fail closed on composite holdings; do not silently skip.

Retained molecular water includes embedded lumen water once, not H/O in sugar.
Combined digestive mass includes crystalline food + pure solvent + full
composite mass once. Ingestion must check crystal and combined capacity;
provisioning pure-owner and combined capacity; drinking body and total
retained water including embedded water. Existing code does NOT support these
composite-aware checks. No new hunger/thirst relief, ATP, metabolic energy,
or assumed heat-neutral formation. Chemistry/Physics must reconcile thermal
donor temperature representation and exact energy/reference conventions.
No extrapolation to 37 C, no unsupported composition or automatic correction.

After turnover/provisioning, inspect actual live boundary and propose formation.
A proposal includes lifecycle identity, individual/profile, interval, stage,
revision, source/owner/component identities, expected endpoint and required
heat authorization. It is not a reservation. Arbitration must decide whether
formation has priority over residual fine transport; strict retention may
indefinitely block transfer, and surplus transfer may destroy a feasible
whole-solvent formation candidate. Neither policy is approved. Fresh selection
at execution, no reuse of stale all-individual planning revisions. Only a
reviewed atomic authority can publish mass, energy, IDs and cursor; reject all
unsupported prerequisites before mutation. After commit re-read actual holdings
and revision before considering residual transport, never reuse consumed IDs.
An eligible-but-unavailable candidate is not an execution failure if the
approved stage contract explicitly completes a no-op; stale revision, invalid
owner, allocator failure or unsupported thermal settlement at attempted commit
must fail closed, not switch to a different sample or pretend no-op.

## 3. Receipt, publication and failure protocol

Proposed envelope (not API): worldScope, agentId, profileId, tick, startMs,
endMs, stage, revisionBefore/After, actual committed/no-op status, cursorAfter,
actual receipt ref, physical lineage, material/phase/component/owner balances,
thermal reference/settlement evidence. Authority identity supplied by trusted
controller, not authenticated by a string. Stage receipt refers to committed
physical transaction, not proposal. Positive receipt publication immediately
after return, before event append or later stage; bounded latest per-agent/stage
evidence survives failure, even if bounded ledger evicts event. No-op records
have zero transfer, unchanged revision and allocator, no physical transaction
or success event; cursor advances exactly once. Commit revision semantics must
be agreed by Chemistry; initial proposal one atomic inventory revision per
positive formation, including heat, never separate compensating transactions.
Do not infer actual energy from predicted endpoint. Preserve actual before/
after revision and allocation evidence even if later publication fails.

Ready preflight failure before tick mutation leaves unchanged state; once
tick begins, failure latches tick/phase/agent and prohibits stepping, public
actions and maintenance. Rejecting ordinary action under existing action
contract is a resolved outcome, NOT equivalent to a failed stage transaction.
Transaction failure preserves pre-call revision, cursor, samples and stage
cursor; earlier actions/turnover/provisioning/other agents remain committed.
Failure after formation before receipt event, residual transport or cognition
preserves actual formation; never replay or compensate it at World level.
Failure before completedTick keeps prior completed tick; maintenance failure
after completedTick keeps completed logical interval, but is not ready.
No full World restore or crash-safe persistence. Trusted synchronous runtime:
exported helpers are not hostile-code security boundaries. Future private
controller capability/receipt publication must be reviewed; no external
calling of internal helpers as a production interface.

Independent QA must reconstruct exact positive/no-op/failed actual transactions,
all live and retired IDs, per-owner/component and elemental conservation,
temperature/reference energy, aggregate capacity, unchanged unrelated samples,
protected references, cursor/revision, action/feedback ordering and failed prefix.
Existing version-1 observers must reject unsupported union schemas before
wrappers. Preserve existing positive controls, disabled snapshot parity,
permuted population replay, bounded event retention and paired restoration
where supported. Include actual allocator/transaction failures and event faults,
distinguish observer assertion from intended production rejection. New tests in
this PR are contract examples only, not evidence of a physical reaction.

## 4. ICCC actual-request boundary: observed blocker

world-search-recovery.ts planRecovery currently calls decideSearchRecovery,
publishes discoveryState, recoveryState and decision together. The decision's
nextState contains adaptive.pending {goal,kind,targetId,sequence,search},
commitment.goal, recovery.pending {to,survey,returning}; discovery planning
may change target/distance metadata. resolveAdaptiveFeedback rejects wrong
kind/owner/tick, validates consumption sequence/target/relief and debits
the actual pending goal. resolveSearchRecoveryFeedback additionally rejects
a successful move at any endpoint other than pending.to. A mismatched
same-kind move is therefore NOT safe. Retaining a survival survey stamp
could falsely debit its budget and later credit coverage. Changing only
agent.decision, pending.to, or fabricating an idle/rest feedback is not a
general adapter. Re-running planning or ingestion is also forbidden.

Proposed Intelligence-owned split (future API, not implemented):
  1. Observe/reconcile: use the single existing Observation, memory snapshot
     and observation-updated discovery, including genuine prior survey
     reconciliation and source/capacity updates. Separate these facts from
     choice-dependent commitment, target stamps and survey/return planning.
  2. Propose baseline and optional local investigation independently, pure
     and bounded; preserve explanatory baseline but do not publish discarded
     nextState or candidate discovery target.
  3. World arbitration chooses one ordinary action. Survival veto wins.
     Start with ONLY optional baseline explore move -> legal alternative
     local move, no survival search, return/delivery, active protected goal,
     mandatory rest, requestable food/water, urgent raw food/water/rest
     or unresolved headroom. Baseline rest/gather/return/feed/drink/idle
     delegates unchanged. A blocked vital need is not permission. ICCC-0
     provisional .55 urgency is an additional veto, not validated physiology;
     require Biology-approved headroom, otherwise shadow only. No action
     solely for curiosity to consume, harvest, transform or access host.
  4. Finalize one actual selection from same observed facts, binding owner,
     worldScope, tick, action identity (including exact endpoint or consumption
     target/profile/sequence), origin and bounded ticket. For narrowly approved
     ordinary explore keep goal explore, target/sequence null, search=false,
     survey=null, returning=false, no altered discovery target. Preserve
     genuine observed evidence and existing explore accounting. No new goal
     enum or second commitment. Reject candidate if baseline selection has
     choice-dependent side effects not explicitly reconstructed by Intelligence.
     Publish only this finalized state after validation, not baseline proposal
     plus edits. All individual plans finalize before any actions.
  5. Execute exact selected request once through existing executor. Actual
     rejection, forced rest, actual receipt or successful endpoint bind to that
     identity, not intention text. No fallback second move/action in same tick.
     Do not change selection late if a candidate becomes unsafe: ordinary
     executor may reject or force rest, then resolve actual feedback. Recheck
     survival at next planning boundary; no policy bypass of physical rules.
  6. Existing feedback receives actual request, actual outcome and matched
     endpoint/receipt. Curiosity ticket separately records attempted/committed/
     interrupted/awaiting observation; one outcome cannot grant second action,
     relief, skills or survey credit. Rejection/forced rest consumes an
     attempted budget if selected, but is censored for prediction requiring
     successful observation; no unexecuted proposal charged as attempt.
     Before dispatch interruption delegates baseline; during dispatch only
     actual executor result matters. After commit preserve evidence, even if
     later digestive/biology/feedback stages fail; fail-stop, no replay.
  7. Next normal observation at tick+1 matches owner, scope, ticket, exact
     committed endpoint and visibility predicate. Movement success alone is
     not evidence of a discovered fact. Occluded/absent-unobserved, changed
     endpoint, missed tick, interrupted or rejected ticket are censored.
     Valid passive evidence remains separately labeled; do not observe again
     or update memory twice. Prior actual survival survey credit, if any, is
     reconciled by the existing recovery authority, never by curiosity.

The test-only narrow adapter demonstrates conditional endpoint rebinding
on real ordinary-explore planning state with no survey/return and unmodified
discovery. It is NOT the general observation/selection split, not a trusted
runtime adapter, not a new cognitive policy and not approval to activate.
Its headroom boolean is a synthetic gate, not an actual Biology assessment.
Detached direct action fixture uses existing executor once; it is not a
stepWorld curiosity run. No live state publication from the proposed adapter.
Broader modes (plain motivation, adaptive only, search recovery with survival
commitment, player commands) need independently approved finalizers. If no
safe selection-neutral separation is available, keep curiosity shadow-only.

## 5. Specialist coordination and gates

Intelligence: own observation-fact vs selection-side-effect separation,
review explore commitment and rejected/forced-rest accounting, request/ticket
identity, bounded state and subsequent evidence. Do not mutate arbitrary
recovery snapshots to bypass validator. World owns dispatch and phase latch.
Biology: specify actual headroom and interruption criteria including raw
urgency, fatigue, mandatory rest, retained water/food and blocked reacquisition;
approve no-op vs unsupported/rejected reaction classification and exact
stage order/retention arbitration. No clinical threshold implied.
Physics/Chemistry: unified donor/endpoint/thermal reference and one-inventory
transaction including all lineage, exact capacity and heat settlement.
Performance: bounded latest receipt/ticket storage, deterministic work/capture
limits, no loss of physical history. QA: independent actual request/receipt
matching, exactly-once observation, survival controls, failures between
every committed stage, no-op/rejection distinction and positive autonomous
investigation only after activation approval. Architecture must reconcile
PR #90/#91, coordinate specialist contracts and explicitly approve each future
activation. No merge, no production code changes, no full restoration claim.

Run npm test, npm run typecheck, npm run build via CI. Report actual logs
separately; synthetic trace events never count as physical commits.
