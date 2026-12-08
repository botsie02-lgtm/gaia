/** Privileged World adapter. No duplicate writable physiology or water store. */
import type { Agent, Position, WaterSource, World } from './model.js';
import type { AgentAction } from './agents/index.js';
import { PhysicalConsumption } from './biology/consumption/index.js';
import { resourceOwnerId } from './resource-actions/index.js';
import { resolved } from './world-biology.js';
import { nutritionRegistration, bindFoodSources } from './world-feeding.js';
import { solventRegistration } from './world-digestive-solvent.js';
import { CONSUMPTION_QUANTUM_NG } from './biology/metabolism/compartments.js';
import { turnoverRegistration } from './world-survival.js';
import type { ResolvedAction } from './world-biology.js';

export interface WaterSourceOptions extends Readonly<Position> {
  readonly massKg: number;
  readonly temperatureC: number;
}
export interface WorldDrinkingOptions {
  readonly sources: readonly WaterSourceOptions[];
  readonly doseKg: number;
  readonly bodyCapacityKg: number;
  readonly thirstReliefPerKg: number;
}
const grid = (n: number, zero = false): boolean =>
  Number.isSafeInteger(n * 1024) && (zero ? n >= 0 : n > 0);

export function createDrinkingConfig(input: WorldDrinkingOptions): WorldDrinkingOptions {
  if (!input || !Array.isArray(input.sources) || input.sources.length === 0 ||
      !grid(input.doseKg) || !grid(input.bodyCapacityKg, true) ||
      !Number.isFinite(input.thirstReliefPerKg) || input.thirstReliefPerKg < 0 ||
      !Number.isFinite(input.bodyCapacityKg * input.thirstReliefPerKg))
    throw new RangeError('Invalid drinking configuration');
  const positions = new Set<string>();
  let total = 0;
  const sources = input.sources.map(s => {
    if (!s || !Number.isSafeInteger(s.x) || !Number.isSafeInteger(s.y) ||
        !grid(s.massKg) || !Number.isFinite(s.temperatureC) || s.temperatureC < 0 || s.temperatureC > 100)
      throw new RangeError('Invalid liquid water source');
    const key = s.x + ':' + s.y;
    if (positions.has(key)) throw new RangeError('Duplicate source position');
    positions.add(key);
    total += s.massKg * 1024;
    if (!Number.isSafeInteger(total)) throw new RangeError('Water mass exceeds exact grid');
    return Object.freeze({ x: s.x, y: s.y, massKg: s.massKg, temperatureC: s.temperatureC });
  });
  return Object.freeze({ sources: Object.freeze(sources), doseKg: input.doseKg,
    bodyCapacityKg: input.bodyCapacityKg, thirstReliefPerKg: input.thirstReliefPerKg });
}

/** Allocate IDs before the one-time physical inventory initialization. */
export function allocateWaterSources(world: World): void {
  if (!world.drinking) return;
  const sources: WaterSource[] = world.drinking.sources.map(s => ({
    id: world.nextEntityId++, kind: 'water-source', x: s.x, y: s.y,
    availableKg: s.massKg,
  }));
  Object.defineProperty(world, 'waterSources', { value: Object.freeze(sources), enumerable: true });
}

export function initializeDrinking(world: World): void {
  const cfg = world.drinking, inventory = world.physicalInventory;
  if ((!cfg && !world.feeding) || !inventory || !world.biology || (cfg && !world.waterSources)) throw new Error('Consumption bootstrap missing');
  const authority = PhysicalConsumption.initialize(inventory,
    (world.waterSources ?? []).map(s => resourceOwnerId('deposit', s.id)),
    world.agents.map(a => ({ agentId: a.id, physiology: world.biology!.initial,
      config: { capacityKg: cfg?.bodyCapacityKg ?? 0, thirstReliefPerKg: cfg?.thirstReliefPerKg ?? 0 } })), turnoverRegistration(world), nutritionRegistration(world), solventRegistration(world));
  Object.defineProperty(world, 'consumption', { value: authority, enumerable: true });
  for (const source of world.waterSources ?? []) {
    Object.defineProperty(source, 'availableKg', { get: () =>
      inventory.forOwner(resourceOwnerId('deposit', source.id))
        .filter(s => s.materialId === 'water' && s.phase === 'liquid')
        .reduce((n,s) => n+s.massKg, 0), enumerable: true, configurable: false });
    Object.freeze(source);
  }
  bindFoodSources(world);
  for (const agent of world.agents) {
    // No independent writable biology was initialized for these agents.
    const id = agent.id;
    Object.defineProperty(agent, 'biology', { get: () => authority.getBody(id).physiology,
      enumerable: true, configurable: false });
  }
}

export function individualDrinking(world: World, agent: Agent) {
  const body = world.consumption?.getBody(agent.id);
  if (!body || !world.drinking) return undefined;
  let freeCapacityKg=body.config.capacityKg-world.consumption!.reservoirMassKg(agent.id);
  if(world.digestiveSolvent){
    const c=world.consumption!,state=c.getSolventProvisioning(agent.id),water=c.retainedWaterBalances(agent.id);
    freeCapacityKg=Math.min(freeCapacityKg,Math.floor((state.totalWaterCapacityNg-water.totalNg)/CONSUMPTION_QUANTUM_NG)/1024);
  }
  return Object.freeze({ doseKg: world.drinking.doseKg,
    freeCapacityKg,
    sequence: body.lastSequence + 1 });
}

/** All registered agents are permitted to drink from scenario-authorized
 * sources, only while standing on the source tile. No other owner is eligible. */
export function executeDrink(world: World, agent: Agent,
  action: Extract<AgentAction, { kind: 'drink' }>): ResolvedAction {
  const reject = (reason: string) => resolved(world, agent, 'drink', 'rejected', reason);
  const consumption = world.consumption, inventory = world.physicalInventory;
  const source = world.waterSources?.find(s => s.id === action.targetId);
  if (!consumption || !inventory || !world.drinking || !source || !world.agents.includes(agent))
    return reject('unauthorized-source-or-agent');
  if (source.x !== agent.x || source.y !== agent.y ||
      world.terrain[source.y * world.width + source.x] === 'water') return reject('not-at-source');
  // Capture revision at resolution, not at planning: earlier agents may commit.
  // The request's original sequence is preserved; never assign a new one on retry.
  let receipt;
  try {
    receipt = consumption.drink({ kind: 'drink', materialId: 'water', phase: 'liquid',
      agentId: agent.id, sourceOwnerId: resourceOwnerId('deposit', source.id),
      expectedInventoryRevision: inventory.revision, sequence: action.sequence, massKg: world.drinking.doseKg });
  } catch (error) {
    if (error instanceof RangeError || error instanceof TypeError) return reject('drink-rejected');
    throw error;
  }
  world.history.append({ tick: world.tick, kind: 'biology.drunk', actorId: agent.id, targetId: source.id,
    details: { massKg: receipt.massKg, materialId: receipt.materialId, phase: receipt.phase,
      sequence: receipt.sequence, inventoryRevision: receipt.inventoryRevision,
      sourceOwnerId: receipt.sourceOwnerId, reservoirOwnerId: receipt.reservoirOwnerId,
      reservoirMassKgAfter: receipt.reservoirMassKgAfter, mappedRelief: receipt.mappedRelief,
      thirstRelief: receipt.thirstRelief, thirstAfterRelief: receipt.physiology.thirst,
      movements: receipt.movements.map(s => ({ ...s })) } });
  return Object.freeze({ ...resolved(world, agent, 'drink'), drinking: receipt });
}
