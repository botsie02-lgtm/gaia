import type { ResourceOwnerId } from '../../resource-actions/index.js';

/** Immutable reference profile, not a digestion or energy-production model. */
export const SUCROSE_FOOD_PROFILE = Object.freeze({
  id: 'sucrose-crystal-v1' as const,
  materialId: 'sucrose' as const,
  phase: 'solid' as const,
  biologicalProfileId: 'sucrose-digesting-omnivore-v1' as const,
  carbohydrateKgPerKg: 1,
  grossCombustionEnergyJPerKg: 16_490_000,
  referenceFoodEnergyJPerKg: 16_000_000,
});
export type FoodProfile = typeof SUCROSE_FOOD_PROFILE;
export function getFoodProfile(id: string): FoodProfile {
  if (id !== SUCROSE_FOOD_PROFILE.id) throw new RangeError('Unknown food profile');
  return SUCROSE_FOOD_PROFILE;
}
export type DigestiveOwnerId = `digestive-food:${number}`;
export function digestiveFoodOwnerId(agentId: number): DigestiveOwnerId {
  if (!Number.isSafeInteger(agentId) || agentId <= 0) throw new RangeError('Invalid digestive owner ID');
  return `digestive-food:${agentId}`;
}
export interface FoodSourceRegistration {
  readonly sourceOwnerId: ResourceOwnerId;
  readonly foodProfileId: string;
}
export interface NutritionRegistration {
  readonly agentId: number;
  readonly biologicalProfileId: string;
  readonly capacityKg: number;
  /** Synthetic normalized hunger reduction per kg ingested. */
  readonly hungerReliefPerKg: number;
}
export interface NutritionOptions {
  readonly sources: readonly FoodSourceRegistration[];
  readonly individuals: readonly NutritionRegistration[];
}
export interface NutritionState extends NutritionRegistration {
  readonly digestiveOwnerId: DigestiveOwnerId;
  readonly lastFeedingSequence: number;
}
export interface NutritionSnapshot {
  readonly version: 1;
  readonly sources: readonly FoodSourceRegistration[];
  readonly individuals: readonly NutritionState[];
}
