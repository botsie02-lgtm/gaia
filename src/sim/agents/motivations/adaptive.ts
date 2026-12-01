import { createMotivationConfig, decideMotivatedAgent, restoreGoalState } from './index.js';
import type { Goal, GoalEvaluation, GoalState, MotivationConfig, MotivationInput, MotivatedDecision } from './index.js';
import type { AgentAction } from '../index.js';
import type { ObservedWaterSource } from '../../perception/index.js';

const GOALS = ['obtain-water', 'obtain-food', 'rest', 'gather', 'explore'] as const;
const KINDS = ['move', 'drink', 'feed', 'harvest', 'deliver', 'rest', 'idle'] as const;
type Kind = AgentAction['kind'];
const MAX_COUNT = 65535;
const MAX_SOURCES = 8;
const SEARCH_BUDGET = 8;
const ROUTE_BUDGET = 24;
const RETRY_TICKS = 12;
const REJECT_TICKS = 6;

export interface GoalEvidence {
  readonly goal: Goal;
  readonly unsuccessful: number;
  readonly rejected: number;
  readonly discoveries: number;
  readonly successes: number;
  readonly streak: number;
  readonly retryAt: number;
  readonly lastAttemptTick: number;
}
interface SourceEvidence {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly availableKg: number;
  readonly retryAt: number;
}
interface Pending {
  readonly goal: Goal | null;
  readonly kind: Kind;
  readonly targetId: number | null;
  readonly sequence: number | null;
  readonly search: boolean;
}
/** Fixed five records, at most eight local source stamps, one unresolved request. */
export interface AdaptiveState {
  readonly version: 1;
  readonly observerId: number;
  readonly lastTick: number;
  readonly commitment: GoalState;
  readonly evidence: readonly GoalEvidence[];
  readonly sources: readonly SourceEvidence[];
  readonly hadCapacity: boolean | null;
  readonly searchStreak: number;
  readonly searchRetryAt: number;
  readonly lastSearchTick: number;
  readonly pending: Pending | null;
}
/** Controller projects only the individual's actual receipt, never global history.
 * A successful drink requires its original sequence, target and actual relief.
 * Movement is not relief. Forced rest is not a rejection of the selected goal. */
export interface AdaptiveFeedback {
  readonly agentId: number;
  readonly tick: number;
  readonly requested: Kind;
  readonly actual: Kind | 'rejected';
  readonly status: 'succeeded' | 'failed';
  readonly drink?: Readonly<{ targetId: number; sequence: number; relief: number }>;
  readonly feed?: Readonly<{ targetId:number; sequence:number; relief:number }>;
}
export interface AdaptiveEvaluation {
  readonly goal: Goal;
  readonly baseScore: number | null;
  readonly progressPenalty: number;
  readonly score: number | null;
  readonly blockedUntil: number | null;
}
export interface AdaptiveDecision {
  readonly base: MotivatedDecision;
  readonly desiredGoal: Goal;
  readonly selectedGoal: Goal | null;
  readonly decision: MotivatedDecision['decision'];
  readonly evaluations: readonly AdaptiveEvaluation[];
  readonly nextState: AdaptiveState;
  readonly reason: 'mandatory-rest' | 'persist' | 'adaptive-best' | 'idle';
}
const inc = (n: number): number => Math.min(MAX_COUNT, n + 1);
function int(n: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): asserts n is number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min || n > max)
    throw new RangeError('Invalid adaptive integer');
}
function obj(v: unknown): asserts v is Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new TypeError('Invalid adaptive record');
}
function goal(v: unknown): v is Goal { return GOALS.includes(v as Goal); }
function kind(v: unknown): v is Kind { return KINDS.includes(v as Kind); }
function future(tick: number, delta: number): number { return Math.min(Number.MAX_SAFE_INTEGER, tick + delta); }
function sameSource(a: SourceEvidence, b: ObservedWaterSource): boolean {
  return a.id === b.id && a.x === b.x && a.y === b.y && a.availableKg === b.availableKg;
}
function blank(g: Goal): GoalEvidence {
  return { goal: g, unsuccessful: 0, rejected: 0, discoveries: 0, successes: 0, streak: 0, retryAt: 0, lastAttemptTick: 0 };
}
export function createAdaptiveState(observerId: number, tick = 0): AdaptiveState {
  return restoreAdaptiveState({ version: 1, observerId, lastTick: tick,
    commitment: { version: 1, observerId, lastTick: tick, goal: null, sinceTick: tick },
    evidence: GOALS.map(blank), sources: [], hadCapacity: null, searchStreak:0, searchRetryAt:0, lastSearchTick:tick, pending: null });
}
/** Validate and detach trusted save data. No physical receipt authentication. */
export function restoreAdaptiveState(value: unknown): AdaptiveState {
  obj(value);
  const { version, observerId, lastTick, hadCapacity, searchStreak, searchRetryAt, lastSearchTick } = value;
  int(observerId, 1); int(lastTick);
  int(searchStreak,0,SEARCH_BUDGET); int(searchRetryAt); int(lastSearchTick,0,lastTick);
  if (searchRetryAt > future(lastTick, RETRY_TICKS)) throw new RangeError('Invalid shared search retry');
  if (version !== 1 || (hadCapacity !== null && typeof hadCapacity !== 'boolean'))
    throw new TypeError('Invalid adaptive version or capacity flag');
  const commitment = restoreGoalState(value.commitment);
  if (commitment.observerId !== observerId || commitment.lastTick !== lastTick)
    throw new RangeError('Mismatched commitment');
  if (!Array.isArray(value.evidence) || value.evidence.length !== GOALS.length ||
      !Array.isArray(value.sources) || value.sources.length > MAX_SOURCES)
    throw new RangeError('Invalid adaptive bounds');
  const evidence = value.evidence.map((e: unknown, i: number): GoalEvidence => {
    obj(e);
    const { goal: g, unsuccessful, rejected, discoveries, successes, streak, retryAt, lastAttemptTick } = e;
    if (g !== GOALS[i]) throw new TypeError('Invalid evidence ordering');
    int(unsuccessful,0,MAX_COUNT); int(rejected,0,MAX_COUNT); int(discoveries,0,MAX_COUNT);
    int(successes,0,MAX_COUNT); int(streak,0,ROUTE_BUDGET); int(retryAt); int(lastAttemptTick,0,lastTick);
    if (retryAt > future(lastTick, RETRY_TICKS)) throw new RangeError('Invalid retry tick');
    return Object.freeze({ goal: g as Goal, unsuccessful, rejected, discoveries, successes, streak, retryAt, lastAttemptTick });
  });
  const ids = new Set<number>();
  const sources = value.sources.map((s: unknown): SourceEvidence => {
    obj(s); const { id, x, y, availableKg, retryAt } = s;
    int(id,1); int(x); int(y); int(retryAt);
    if (typeof availableKg !== 'number' || !Number.isSafeInteger(availableKg * 1024) ||
        availableKg < 0 || ids.has(id) || retryAt > future(lastTick, REJECT_TICKS))
      throw new RangeError('Invalid source stamp');
    ids.add(id); return Object.freeze({ id,x,y,availableKg,retryAt });
  });
  let pending: Pending | null = null;
  if (value.pending !== null) {
    obj(value.pending);
    const { goal: g, kind: k, targetId, sequence, search } = value.pending;
    if ((g !== null && !goal(g)) || g !== commitment.goal || !kind(k) || typeof search !== 'boolean')
      throw new TypeError('Invalid pending request');
    if (targetId !== null) int(targetId,1);
    if (sequence !== null) int(sequence,1);
    if ((k === 'drink' || k === 'feed') !== (sequence !== null) ||
        (k === 'drink' && (g !== 'obtain-water' || targetId === null)) ||
        (k === 'feed' && (g !== 'obtain-food' || targetId === null)) ||
        (search && (k !== 'move' || (g !== 'obtain-water' && g !== 'obtain-food'))))
      throw new TypeError('Invalid pending action');
    pending = Object.freeze({ goal:g, kind:k, targetId, sequence, search });
  }
  return Object.freeze({ version:1, observerId,lastTick,commitment,
    evidence:Object.freeze(evidence), sources:Object.freeze(sources), hadCapacity,searchStreak,searchRetryAt,lastSearchTick,pending });
}

/** Exactly one feedback application per planned tick in a linear state chain. */
export function resolveAdaptiveFeedback(state: AdaptiveState, feedback: AdaptiveFeedback): AdaptiveState {
  const s = restoreAdaptiveState(state), p = s.pending;
  if (!p || feedback.agentId !== s.observerId || feedback.tick !== s.lastTick ||
      feedback.requested !== p.kind) throw new RangeError('Missing or mismatched pending feedback');
  const failed = feedback.actual === 'rejected';
  if (feedback.status !== (failed ? 'failed' : 'succeeded') ||
      (!failed && feedback.actual !== p.kind && feedback.actual !== 'rest'))
    throw new TypeError('Invalid resolved outcome');
  const drink = feedback.drink;
  if (feedback.actual === 'drink') {
    if (!drink || drink.targetId !== p.targetId || drink.sequence !== p.sequence ||
        !Number.isFinite(drink.relief) || drink.relief < 0 || drink.relief > 1)
      throw new RangeError('Invalid committed drink feedback');
  } else if (drink !== undefined) throw new TypeError('Non-drink feedback cannot report relief');

  const feed=feedback.feed;
  if(feedback.actual==='feed'){
    if(!feed||feed.targetId!==p.targetId||feed.sequence!==p.sequence||
      !Number.isFinite(feed.relief)||feed.relief<0||feed.relief>1)
      throw new RangeError('Invalid committed feed feedback');
  }else if(feed!==undefined)throw new TypeError('Non-feed feedback cannot report hunger relief');

  const evidence = s.evidence.map(e => {
    if (e.goal !== p.goal || (feedback.actual === 'rest' && p.kind !== 'rest')) return e;
    const biologicalSearch = e.goal === 'obtain-water' || e.goal === 'obtain-food';
    const progress = biologicalSearch ? (feedback.actual === 'drink' && drink!.relief > 0 || feedback.actual==='feed' && feed!.relief>0) :
      !failed && (feedback.actual === 'harvest' || feedback.actual === 'deliver' || feedback.actual === 'rest');
    if (progress) return { ...e, successes:inc(e.successes), streak:0, retryAt:0, lastAttemptTick:s.lastTick };
    // Ordinary known-target movement is not goal completion, but receives no
    // failure debit unless rejected. Biological travel has a larger finite budget.
    if (!failed && !biologicalSearch) return { ...e, lastAttemptTick:s.lastTick };
    const streak = Math.min(ROUTE_BUDGET, e.streak + 1);
    const budget = biologicalSearch ? (p.search ? SEARCH_BUDGET : ROUTE_BUDGET) : 3;
    const pause = streak >= budget;
    return { ...e, unsuccessful:inc(e.unsuccessful), rejected:failed ? inc(e.rejected) : e.rejected,
      streak:pause ? 0 : streak, retryAt:pause ? future(s.lastTick, RETRY_TICKS) : e.retryAt, lastAttemptTick:s.lastTick };
  });
  const sources = s.sources.map(x => failed && p.kind === 'drink' && x.id === p.targetId ?
    { ...x, retryAt:future(s.lastTick,REJECT_TICKS) } : x);
  // Food and water generic exploration use the same frontier planner. Count
  // that shared no-relief effort once, regardless of which motive named it.
  const searching = p.search && feedback.actual !== 'rest';
  const shared = searching ? s.searchStreak + 1 : s.searchStreak;
  const pause = searching && shared >= SEARCH_BUDGET;
  return restoreAdaptiveState({ ...s, evidence, sources,
    searchStreak:pause ? 0 : shared,
    searchRetryAt:pause ? future(s.lastTick,RETRY_TICKS) : s.searchRetryAt,
    lastSearchTick:searching ? s.lastTick : s.lastSearchTick, pending:null });
}

/** Explicit opt-in; default decideMotivatedAgent is unchanged.
 * No state advance, observation ingestion or relief occurs here. */
export function decideAdaptiveAgent(input: MotivationInput, previous: AdaptiveState,
  overrides: Partial<MotivationConfig> = {}): AdaptiveDecision {
  const s = restoreAdaptiveState(previous), o = input.observation;
  if (s.observerId !== o.observer.id || s.lastTick >= o.tick || s.pending)
    throw new RangeError('Expected earlier resolved individual adaptive state');
  const c = createMotivationConfig(overrides);
  const raw = decideMotivatedAgent({ ...input, previous:s.commitment }, c);
  const capacity = input.drinking ? input.drinking.freeCapacityKg >= input.drinking.doseKg : null;
  let sources = [...s.sources];
  let discoveries = 0;
  // Only real positive observations may reopen failed evidence. Remembering
  // or re-seeing an unchanged stamp is not a new discovery within the window.
  for (const v of [...(o.waterSources ?? [])].sort((a,b) => a.id-b.id)) {
    const old = sources.find(x => x.id === v.id);
    const changed = !old || !sameSource(old,v);
    if (changed && capacity && v.availableKg >= input.drinking!.doseKg) discoveries++;
    sources = [{ id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,
      retryAt:changed ? 0 : old!.retryAt }, ...sources.filter(x => x.id !== v.id)].slice(0,MAX_SOURCES);
  }
  const reopened = capacity === true && s.hadCapacity === false;
  if (reopened) sources = sources.map(x => ({ ...x, retryAt:0 }));
  const evidence = s.evidence.map(e => {
    if (e.goal === 'obtain-water' && (discoveries > 0 || reopened))
      return { ...e, discoveries:Math.min(MAX_COUNT,e.discoveries+discoveries), streak:0, retryAt:0 };
    // A partially used budget must not become a permanent penalty when another
    // goal wins. After a full interval without attempts, restore the score.
    if (o.tick-e.lastAttemptTick >= RETRY_TICKS && e.retryAt <= o.tick)
      return { ...e, streak:0, retryAt:0 };
    return e;
  });

  // Rejected drink: temporarily exclude that exact source from planning,
  // not from actual perception or memory. New quantity/location lifts delay.
  const excluded = new Set(sources.filter(x => x.retryAt > o.tick).map(x => x.id));
  const base = excluded.size ? decideMotivatedAgent({ ...input, previous:s.commitment,
    observation:{ ...o, ...(o.waterSources ? { waterSources:o.waterSources.filter(v => !excluded.has(v.id)) } : {}) },
    memory:{ ...input.memory, entries:input.memory.entries.filter(e =>
      e.value.kind !== 'water-source' || !excluded.has(e.value.id)) } },c) : raw;
  const resetSearch = o.tick-s.lastSearchTick >= RETRY_TICKS && s.searchRetryAt <= o.tick;
  const searchStreak = resetSearch ? 0 : s.searchStreak;
  const searchRetryAt = resetSearch ? 0 : s.searchRetryAt;
  const evaluations = base.evaluations.map((e): AdaptiveEvaluation => {
    const ev = evidence.find(x => x.goal === e.goal)!;
    const directDrink = e.decision?.action.kind === 'drink' || e.decision?.action.kind==='feed';
    const retryAt = Math.max(ev.retryAt, e.feasibility === 'search-only' ? searchRetryAt : 0);
    const cooling = retryAt > o.tick && !directDrink;
    // Unknown search and repeated rejection lose utility as evidence accumulates,
    // not as biological urgency decreases. Direct known consumption stays viable.
    const progressPenalty = directDrink ? 0 : Math.min(.24, Math.max(ev.streak, e.feasibility === 'search-only' ? searchStreak : 0) * .03);
    return Object.freeze({ goal:e.goal, baseScore:e.score, progressPenalty,
      score:e.score === null || cooling ? null : e.score-progressPenalty,
      blockedUntil:cooling ? retryAt : null });
  });
  const eligible = evaluations.filter(e => e.score !== null && e.score > 0)
    .sort((a,b) => b.score!-a.score!);
  let selected = eligible[0]?.goal ?? null;
  let reason: AdaptiveDecision['reason'] = selected ? 'adaptive-best' : 'idle';
  const committed = eligible.find(e => e.goal === s.commitment.goal);
  const active = o.tick-s.commitment.sinceTick < c.maxCommitmentTicks;
  if (raw.reason === 'legacy-rest') { selected = 'rest'; reason = 'mandatory-rest'; }
  else if (selected && committed && active && selected !== committed.goal &&
    eligible[0]!.score!-committed.score! <= c.switchMargin) {
    selected = committed.goal; reason = 'persist';
  }
  const chosen: GoalEvaluation | undefined = base.evaluations.find(e => e.goal === selected);
  const decision = chosen?.decision ?? Object.freeze({ intention:'No positive adaptive goal', action:Object.freeze({ kind:'idle' as const }) });
  // Retain a stamp for a reachable remembered source even if not currently visible.
  if (chosen?.goal === 'obtain-water' && chosen.targetId !== null &&
      !sources.some(x => x.id === chosen.targetId)) {
    const v = input.memory.entries.find(e => e.value.kind === 'water-source' && e.value.id === chosen.targetId)?.value;
    if (v?.kind === 'water-source') sources = [{ id:v.id,x:v.x,y:v.y,availableKg:v.availableKg,retryAt:0 },...sources].slice(0,MAX_SOURCES);
  }
  const commitment: GoalState = { version:1, observerId:s.observerId,lastTick:o.tick,goal:selected,
    sinceTick:active && selected !== null && selected === s.commitment.goal ? s.commitment.sinceTick : o.tick };
  const pending: Pending = { goal:selected,kind:decision.action.kind,targetId:chosen?.targetId ?? null,
    sequence:decision.action.kind === 'drink' || decision.action.kind==='feed' ? decision.action.sequence : null,search:chosen?.feasibility === 'search-only' };
  const nextState = restoreAdaptiveState({ ...s,lastTick:o.tick,commitment,evidence,sources,
    hadCapacity:capacity,searchStreak,searchRetryAt,pending });
  return Object.freeze({ base,desiredGoal:raw.desiredGoal,selectedGoal:selected,decision,
    evaluations:Object.freeze(evaluations),nextState,reason });
}
