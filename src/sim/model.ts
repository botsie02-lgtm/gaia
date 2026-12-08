/** Simulation types. This directory must not import browser/UI code. */
import type { EventLedger } from './history/events.js';
import type { SkillConfig, SkillRecord } from './skills/index.js';

import type { AgentMemory } from './memory/index.js';
import type { Observation } from './perception/index.js';
import type { AgentMode, Decision } from './agents/index.js';
import type { GoalState, MotivatedDecision, MotivationConfig } from './agents/motivations/index.js';

/** World policy selection; the existing standalone policy API remains unchanged. */
export type WorldAgentMode = AgentMode | 'motivated';
export type MotivationEvaluation = Omit<MotivatedDecision, 'decision' | 'nextState'>;

import type { PhysicalInventory } from './inventory/index.js';
import type { PhysicalResourceConfig, ResourceMode } from './physical-world.js';

export type Material = 'wood' | 'stone';
export type Terrain = 'grass' | 'dirt' | 'water';
export type Faction = 'settler' | 'neutral' | 'hostile';
export type Position = { x: number; y: number };
export type Inventory = Record<Material, number>;

import type { BiologicalState } from './biology/index.js';
import type { WorldBiologyConfig, ResolvedAction } from './world-biology.js';
import type { PhysicalConsumption } from './biology/consumption/index.js';
import type { WorldFeedingOptions } from './world-feeding.js';
import type { FoodProfile } from './biology/nutrition/index.js';
import type {WorldDigestiveSolventOptions} from './world-digestive-solvent.js';
import type {SolventProvisioningReceipt} from './biology/consumption/index.js';
import type { WorldDrinkingOptions } from './world-drinking.js';
import type { SearchRecoveryState, SearchRecoveryFeedback, RecoveryTuning } from './agents/motivations/search-recovery.js';
import type { RecoveryArbitration } from './world-search-recovery.js';
import type { AdaptiveState, AdaptiveFeedback } from './agents/motivations/adaptive.js';
import type { WorldWasteMaintenanceOptions, WorldWasteMaintenanceState } from './world-waste-maintenance.js';
import type { AdaptiveArbitration, EnhancedTick, WorldTurnoverConfig } from './world-survival.js';

export interface WaterSource extends Readonly<Position> {
  readonly id: number;
  readonly kind: 'water-source';
  readonly availableKg: number;
}

export interface FoodSource extends Readonly<Position> {
  readonly id: number;
  readonly kind: 'food-source';
  readonly materialId: FoodProfile['materialId'];
  readonly phase: FoodProfile['phase'];
  readonly foodProfileId: FoodProfile['id'];
  readonly biologicalProfileId: FoodProfile['biologicalProfileId'];
  readonly availableKg: number;
}

import type { DiscoveryState } from './agents/navigation/discovery.js';
import type { SurveySelection } from './world-discovery.js';

export interface Agent extends Position {
  discoveryState?: DiscoveryState;
  surveySelection?: SurveySelection;
  /** Independent physiological state; absent when biology is disabled. */
  biology?: BiologicalState;
  /** Sole retained commitment authority; absent outside motivated mode. */
  goalState?: GoalState;
  adaptiveState?: AdaptiveState;
  recoveryState?: SearchRecoveryState;
  recoveryArbitration?: RecoveryArbitration;
  adaptiveArbitration?: AdaptiveArbitration;
  adaptiveFeedback?: AdaptiveFeedback | SearchRecoveryFeedback;
  /** Latest pre-action arbitration evidence, not an additional commitment. */
  motivation?: MotivationEvaluation;
  /** Last completed tick, not an intention or direct executor call. */
  lastOutcome?: ResolvedAction;
  readonly latestSolventProvisioning?: SolventProvisioningReceipt;
  id: number;
  kind: 'agent';
  faction: Faction;
  energy: number;
  resting: boolean;
  cargo: Inventory;
  skills: { gathering: SkillRecord };
  readonly memory: AgentMemory;
  observation?: Observation;
  decision?: Decision;
}

export interface Deposit extends Position {
  id: number;
  kind: 'deposit';
  material: Material;
  amount: number;
}

export interface Hearth extends Position {
  id: number;
  kind: 'structure';
  structure: 'hearth';
  /** In prototype units, the amount of wood awaiting combustion. */
  fuel: number;
  /** Abstract heat units, not degrees Celsius yet. */
  heat: number;
  stoneUsed: number;
}

import type { ThermalState } from './environment/index.js';

export interface World {
  /** Authoritative modeled time per logical tick, independent of playback speed. */
  readonly tickDurationSeconds: number;
  readonly biology?: WorldBiologyConfig;
  readonly drinking?: WorldDrinkingOptions;
  readonly feeding?: WorldFeedingOptions;
  readonly foodSources?: readonly FoodSource[];
  readonly waterTurnover?: WorldTurnoverConfig;
  readonly digestiveSolvent?: WorldDigestiveSolventOptions;
  readonly wasteMaintenance?: WorldWasteMaintenanceOptions;
  readonly wasteMaintenanceState?: WorldWasteMaintenanceState;
  readonly adaptive?: true;
  readonly discovery?: true;
  readonly searchRecovery?: RecoveryTuning;
  readonly enhancedTick?: EnhancedTick;
  readonly waterSources?: readonly WaterSource[];
  readonly consumption?: PhysicalConsumption;
  readonly thermal?: ThermalState;
  readonly resourceMode: ResourceMode;
  readonly physicalConfig: PhysicalResourceConfig | null;
  readonly physicalInventory: PhysicalInventory | null;
  readonly agentMode: WorldAgentMode;
  readonly motivationConfig?: MotivationConfig;
  readonly perceptionRange: number;
  readonly memoryCapacity: number;
  seed: number;
  randomState: number;
  tick: number;
  nextEntityId: number;
  width: number;
  height: number;
  terrain: Terrain[];
  hub: Position & { id: number };
  readonly history: EventLedger;
  readonly gatheringSkillConfig: SkillConfig;
  inventory: Inventory;
  agents: Agent[];
  deposits: Deposit[];
  structures: Hearth[];
  stats: { woodHarvested: number; stoneHarvested: number; hearthsBuilt: number };
}
