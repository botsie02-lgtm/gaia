/** FUTURE transaction contract only. No storage implementation, credit
 * function, ATP yield or entitlement to use the reaction reference release. */
export interface FutureMetabolicEnergyStore {
  readonly agentId: number;
  readonly ownerId: string;
  readonly capacityJ: number;
  readonly storedJ: number;
  readonly revision: number;
}
/** An eventual independently audited coupled matter/energy settlement.
 * All quantities are actual joules except signed changes. Chemical
 * reference enthalpy is reported separately and never added as a credit. */
export interface FutureMetabolicEnergySettlement {
  readonly agentId: number;
  readonly startMs: number;
  readonly endMs: number;
  readonly expectedInventoryRevision: number;
  readonly expectedEnergyRevision: number;
  readonly energyOwnerId: string;
  readonly storedBeforeJ: number;
  readonly capacityJ: number;
  readonly actualStorageCreditJ: number;
  readonly actualStorageDebitJ: number;
  readonly storedAfterJ: number;
  readonly actualMechanicalWorkOutJ: number;
  readonly actualHeatOutJ: number;
  readonly actualExternalEnergyInJ: number;
  readonly actualExternalEnergyOutJ: number;
  readonly actualChemicalEnergyChangeJ: number;
  readonly actualSensibleEnergyChangeJ: number;
  readonly referenceChemicalEnthalpyChangeJ: number;
}
