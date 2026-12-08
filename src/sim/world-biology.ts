/** World-owned outcome adapter; physiological rules remain in biology. */
import type { Agent, World } from './model.js';
import type { AgentAction } from './agents/index.js';
import type { DrinkingReceipt, FeedingReceipt, WaterTurnoverReceipt } from './biology/consumption/index.js';
import { advanceBiology, createBiologicalState, createBiologyConfig } from './biology/index.js';
import type { BiologicalState, BiologyConfig, ActivityOutcome } from './biology/index.js';

import { provisionWorldSolvent } from './world-digestive-solvent.js';
import type { SolventProvisioningReceipt } from './biology/consumption/index.js';
import { turnoverTick, finishAdaptive } from './world-survival.js';
import { finishRecovery } from './world-search-recovery.js';

export type ActionKind = AgentAction['kind'];
export type ResolvedActionKind = ActionKind | 'rejected';
export interface ResolvedAction {
  readonly tick: number;
  readonly agentId: number;
  readonly requested: ActionKind;
  /** Actual activity; forced rest is rest even if movement was requested. */
  readonly kind: ResolvedActionKind;
  readonly status: 'succeeded' | 'failed';
  readonly reason?: string;
  readonly drinking?: DrinkingReceipt;
  readonly feeding?: FeedingReceipt;
  readonly waterTurnover?: WaterTurnoverReceipt;
  readonly solventProvisioning?: SolventProvisioningReceipt;
}
export interface WorldBiologyOptions {
  readonly config?: BiologyConfig;
  readonly initial?: Omit<BiologicalState, 'version'>;
  readonly exertion?: Partial<Readonly<Record<'move' | 'harvest' | 'deliver', number>>>;
}
export interface WorldBiologyConfig {
  readonly config: BiologyConfig;
  readonly initial: BiologicalState;
  readonly exertion: Readonly<Record<'move' | 'harvest' | 'deliver', number>>;
}
export const DEFAULT_EXERTION = Object.freeze({ move: 0.5, harvest: 1, deliver: 0.25 });

export function createWorldBiology(options: WorldBiologyOptions = {}): WorldBiologyConfig {
  if (!options || typeof options !== 'object' || Array.isArray(options)) throw new TypeError('Invalid World biology options');
  const exertion = { ...DEFAULT_EXERTION, ...options.exertion };
  for (const kind of ['move', 'harvest', 'deliver'] as const) {
    const value = exertion[kind];
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError('Invalid exertion intensity: ' + kind);
  }
  return Object.freeze({ config: createBiologyConfig(options.config),
    initial: createBiologicalState(options.initial),
    exertion: Object.freeze({ move: exertion.move, harvest: exertion.harvest, deliver: exertion.deliver }) });
}

export function resolved(world: World, agent: Agent, requested: ActionKind,
  kind: ResolvedActionKind = requested, reason?: string): ResolvedAction {
  return Object.freeze({ tick: world.tick, agentId: agent.id, requested, kind,
    status: kind === 'rejected' ? 'failed' : 'succeeded', ...(reason ? { reason } : {}) });
}

/** A rejected action involves no confirmed effort in the current executor.
 * If future rules allow partial effort, report it explicitly rather than infer it. */
export function activityFor(outcome: ResolvedAction, config: WorldBiologyConfig): ActivityOutcome {
  switch (outcome.kind) {
    case 'move': case 'harvest': case 'deliver':
      return { kind: 'exertion', status: 'succeeded', intensity: config.exertion[outcome.kind] };
    case 'rest': return { kind: 'rest', status: 'succeeded' };
    case 'feed': case 'drink': case 'idle': return { kind: 'idle', status: 'succeeded' };
    case 'rejected': return { kind: 'idle', status: 'failed' };
  }
}

/** Only stepWorld calls this once per registered agent per tick.
 * Direct executeAgentAction callers receive a receipt but consume no modeled time. */
export function completeAgentTick(world: World, agent: Agent, outcome: ResolvedAction): void {
  if (outcome.tick !== world.tick || outcome.agentId !== agent.id ||
      agent.lastOutcome?.tick === world.tick) throw new RangeError('Duplicate or mismatched agent tick outcome');
  if(world.enhancedTick?.phase==='failed') throw new Error('Partially completed World is halted');
  if(world.waterTurnover){
    world.enhancedTick!.phase='turnover';
    outcome=Object.freeze({...outcome,waterTurnover:turnoverTick(world,agent)});
  }
  if(world.digestiveSolvent)outcome=Object.freeze({...outcome,solventProvisioning:provisionWorldSolvent(world,agent)});
  if(world.enhancedTick) world.enhancedTick.phase='biology';
  if (world.biology) {
    if (!agent.biology) throw new Error('Living agent missing biological state');
    const activity = activityFor(outcome, world.biology);
    if (world.consumption) {
      // Drink already committed relief. Only advance modeled time here.
      world.consumption.advanceIndividual(agent.id, world.tickDurationSeconds, activity, world.biology.config);
    } else {
      agent.biology = advanceBiology(agent.biology, world.tickDurationSeconds, activity, world.biology.config);
    }
  }
  if(world.adaptive){
    world.enhancedTick!.phase='feedback';
    if(world.searchRecovery)finishRecovery(agent,outcome);
    else finishAdaptive(agent,outcome);
  }
  agent.lastOutcome = outcome;
}
