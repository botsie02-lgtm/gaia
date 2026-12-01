import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { getMaterial } from '../.sim-test/materials/index.js';
import { captureConsumption, inspectConsumptionBoundary } from '../.sim-test/diagnostics/consumption-audit.js';
import { createBiologicalState, advanceBiology } from '../.sim-test/biology/index.js';
import { PhysicalConsumption, getFoodProfile, SUCROSE_FOOD_PROFILE as F,
  digestiveFoodOwnerId, CONSUMPTION_MASS_QUANTUM_KG as Q } from '../.sim-test/biology/consumption/index.js';

const FOOD = 'deposit:5', WATER = 'hub:1', WASTE = 'waste-water:2';
const sugar = (massKg, ownerId = FOOD, temperatureC = 25) =>
  ({ ownerId, materialId: 'sucrose', phase: 'solid', massKg, temperatureC });
const water = (massKg, ownerId = WATER, temperatureC = 20) =>
  ({ ownerId, materialId: 'water', phase: 'liquid', massKg, temperatureC });
const wood = { ownerId: 'structure:9', materialId: 'wood', phase: 'solid', massKg: 2, temperatureC: 35 };
const body = (agentId = 2) => ({ agentId, config: { capacityKg: 0.5, thirstReliefPerKg: 1 },
  physiology: createBiologicalState({ hunger: 0.75, thirst: 0.75, fatigue: 0.25, condition: 0.875 }) });
const nutrition = (agentId = 2, capacityKg = 0.5, hungerReliefPerKg = 2) => ({
  agentId, capacityKg, hungerReliefPerKg, biologicalProfileId: F.biologicalProfileId,
});
const opts = (individuals = [nutrition()], sources = [{ sourceOwnerId: FOOD, foodProfileId: F.id }]) =>
  ({ individuals, sources });
const setup = (samples = [sugar(0.5), water(1)], bodies = [body()], options = opts(), turnover) => {
  const inventory = PhysicalInventory.initialize(samples);
  return { inventory, consumption: PhysicalConsumption.initialize(inventory, [WATER], bodies, turnover, options) };
};
const save = ({ inventory, consumption }) => JSON.stringify({ inventory: inventory.snapshot(), consumption: consumption.snapshot() });
function restore(saved) {
  const data = JSON.parse(saved);
  const inventory = PhysicalInventory.restore(data.inventory);
  return { inventory, consumption: PhysicalConsumption.restore(inventory, data.consumption) };
}
const req = (system, overrides = {}) => ({ kind: 'feed', foodProfileId: F.id, agentId: 2,
  sequence: 1, sourceOwnerId: FOOD, massKg: 0.125, expectedInventoryRevision: system.inventory.revision, ...overrides });
const feed = (system, overrides) => system.consumption.feed(req(system, overrides));
const drink = (system, overrides = {}) => system.consumption.drink({ kind: 'drink', materialId: 'water',
  phase: 'liquid', sourceOwnerId: WATER, agentId: 2, sequence: 1, massKg: 0.25,
  expectedInventoryRevision: system.inventory.revision, ...overrides });
function reject(system, execute, pattern) {
  const before = save(system);
  assert.throws(execute, pattern);
  assert.equal(save(system), before);
}
function totals(inventory) {
  const mass = {};
  let sensibleJ = 0, correction = 0;
  for (const s of inventory.snapshot().samples) {
    mass[s.materialId] = (mass[s.materialId] ?? 0) + s.massKg;
    const y = sensibleEnergyJ(s) - correction;
    const next = sensibleJ + y;
    correction = (next - sensibleJ) - y;
    sensibleJ = next;
  }
  // Independently derive gross content from all sucrose samples, not receipts.
  return { mass, sensibleJ, grossReferenceJ: (mass.sucrose ?? 0) * 16_490_000 };
}
function conserve(inventory, initial) {
  const after = totals(inventory);
  assert.deepEqual(after.mass, initial.mass);
  assert.equal(after.grossReferenceJ, initial.grossReferenceJ);
  assert.ok(Math.abs(after.sensibleJ - initial.sensibleJ) <= 1e-12 * Math.max(1, initial.sensibleJ));
  return after.sensibleJ - initial.sensibleJ;
}

test('sucrose profile is immutable, narrow and traceable; all legacy materials remain non-food', () => {
  assert.equal(getFoodProfile(F.id), F);
  assert.ok(Object.isFrozen(F));
  assert.equal(F.materialId, 'sucrose');
  assert.equal(F.phase, 'solid');
  assert.equal(F.carbohydrateKgPerKg, 1);
  assert.equal(F.grossCombustionEnergyJPerKg, 16_490_000);
  assert.equal(F.referenceFoodEnergyJPerKg, 16_000_000);
  assert.equal(getMaterial('sucrose').densityKgPerM3, 1600);
  assert.equal(getMaterial('sucrose').specificHeatJPerKgK, 1240);
  for (const id of ['wood', 'stone', 'charcoal', 'ash', 'water', 'sucrose', '__proto__']) {
    assert.throws(() => getFoodProfile(id), /Unknown food/);
  }
  assert.throws(() => PhysicalInventory.initialize([{ ...sugar(1), phase: 'liquid' }]), /phase/);
  // The legacy observer is deliberately scoped to its original five materials.
  const system = setup([sugar(1)]);
  const boundary = captureConsumption(system.inventory, system.consumption);
  assert.throws(() => inspectConsumptionBoundary(boundary, { owners: [
    { ownerId: FOOD, role: 'other' }, { ownerId: WATER, role: 'source' },
    { ownerId: 'body-water:2', role: 'body-water' },
  ] }), /invalid sample/);
});

test('disabled nutrition preserves legacy snapshot shape and does not infer feeding from food stocks', () => {
  const inventory = PhysicalInventory.initialize([sugar(1), water(1)]);
  const consumption = PhysicalConsumption.initialize(inventory, [WATER], [body()]);
  const system = { inventory, consumption };
  assert.deepEqual(Object.keys(consumption.snapshot()), ['version', 'inventoryRevision', 'sourceOwners', 'bodies']);
  reject(system, () => feed(system), /Nutrition not registered/);
  drink(system);
  assert.equal(save(restore(save(system))), save(system));
  assert.equal(inventory.forOwner(FOOD)[0].massKg, 1);
});

test('partial feeding preserves physical fields and applies hunger only after the committed transfer', () => {
  const system = setup([sugar(0.5, FOOD, 15), water(1), wood]);
  const { inventory, consumption } = system;
  const initial = totals(inventory);
  const prior = consumption.getBody(2);
  const receipt = feed(system);
  assert.equal(receipt.status, 'succeeded');
  assert.equal(receipt.kind, 'feed');
  assert.equal(receipt.sequence, 1);
  assert.equal(receipt.inventoryRevision, 1);
  assert.equal(receipt.massKg, 0.125);
  assert.equal(receipt.hungerRelief, 0.25);
  assert.equal(receipt.mappedRelief, 0.25);
  assert.equal(receipt.carbohydrateKg, 0.125);
  assert.equal(receipt.ingestedGrossCombustionEnergyJ, 2_061_250);
  assert.equal(receipt.referenceFoodEnergyJ, 2_000_000);
  assert.equal(receipt.metabolicEnergyCreditedJ, 0);
  assert.equal(receipt.digestiveMassKgAfter, 0.125);
  assert.deepEqual(receipt.movements, [{ sourceSampleId: 1, transferredSampleId: 4, massKg: 0.125 }]);
  assert.deepEqual(inventory.get(1), { ...sugar(0.375, FOOD, 15), sampleId: 1 });
  assert.deepEqual(inventory.get(4), { ...sugar(0.125, 'digestive-food:2', 15), sampleId: 4 });
  assert.deepEqual(receipt.physiology, { ...prior.physiology, hunger: 0.5 });
  assert.equal(consumption.getBody(2).physiology, receipt.physiology);
  assert.equal(prior.physiology.hunger, 0.75);
  assert.equal(consumption.getBody(2).lastSequence, 0);
  assert.equal(consumption.getNutrition(2).lastFeedingSequence, 1);
  assert.ok(Object.isFrozen(receipt) && Object.isFrozen(receipt.movements) && Object.isFrozen(receipt.movements[0]));
  conserve(inventory, initial);
});

test('multi-sample feeding retains whole IDs and splits final sample without averaging temperatures', () => {
  const system = setup([sugar(0.0625, FOOD, 10), sugar(0.25, FOOD, 40), water(1, FOOD), wood]);
  const before = totals(system.inventory);
  const receipt = feed(system, { massKg: 0.1875 });
  assert.deepEqual(receipt.movements, [
    { sourceSampleId: 1, transferredSampleId: 1, massKg: 0.0625 },
    { sourceSampleId: 2, transferredSampleId: 5, massKg: 0.125 },
  ]);
  assert.deepEqual(system.inventory.get(2), { ...sugar(0.125, FOOD, 40), sampleId: 2 });
  assert.deepEqual(system.inventory.forOwner('digestive-food:2').map(s => [s.sampleId, s.temperatureC]), [[1, 10], [5, 40]]);
  assert.equal(system.inventory.get(3).ownerId, FOOD);
  conserve(system.inventory, before);
});

test('finite stock and capacity checks are all-or-nothing; food does not disappear as time passes', () => {
  const system = setup([sugar(0.25), sugar(0.125, 'digestive-food:2')], [body()], opts([nutrition(2, 0.375)]));
  reject(system, () => feed(system, { massKg: 0.375 }), /capacity/);
  assert.equal(feed(system, { massKg: 0.25 }).digestiveMassKgAfter, 0.375);
  reject(system, () => feed(system, { sequence: 2 }), /capacity/);
  system.consumption.advanceIndividual(2, 3600, { kind: 'idle', status: 'succeeded' });
  assert.equal(system.consumption.digestiveMassKg(2), 0.375);
  const empty = setup([sugar(0.125)], [body()], opts([nutrition(2, 1)]));
  reject(empty, () => feed(empty, { massKg: 0.25 }), /Insufficient food/);
  feed(empty);
  reject(empty, () => feed(empty, { sequence: 2 }), /Insufficient food/);
});

test('contention rejects stale loser then insufficient stock without changing its cursor or physiology', () => {
  const system = setup([sugar(0.125)], [body(2), body(3)], opts([nutrition(2), nutrition(3)]));
  const loser = req(system, { agentId: 3 });
  const prior = system.consumption.getBody(3);
  feed(system);
  reject(system, () => system.consumption.feed(loser), /Stale/);
  reject(system, () => feed(system, { agentId: 3 }), /Insufficient food/);
  assert.equal(system.consumption.getNutrition(3).lastFeedingSequence, 0);
  assert.equal(system.consumption.getBody(3), prior);
  assert.equal(system.consumption.digestiveMassKg(3), 0);
});

test('mixed feed, drink and turnover retain independent sequences and one physiology', () => {
  const system = setup([sugar(0.5), water(0.5)], [body()], opts(), {
    wasteOwners: [WASTE], individuals: [{ agentId: 2, wasteOwnerId: WASTE, lossMilligramsPerHour: 250000 }],
  });
  const { inventory, consumption } = system;
  const initial = totals(inventory);
  const f = feed(system);
  const d = drink(system);
  assert.equal(f.sequence, 1);
  assert.equal(d.sequence, 1);
  assert.equal(consumption.getBody(2).lastSequence, 1);
  assert.equal(consumption.getNutrition(2).lastFeedingSequence, 1);
  reject(system, () => feed(system), /feeding sequence/);
  reject(system, () => drink(system), /sequence/);
  reject(system, () => consumption.feed(d), /Expected feeding/);
  reject(system, () => consumption.drink(f), /Only liquid water/);
  const prior = consumption.getBody(2);
  const loss = consumption.advanceWaterTurnover({ agentId: 2, startMs: 0, endMs: 3600000, expectedInventoryRevision: inventory.revision });
  assert.equal(loss.massKg, 0.25);
  assert.equal(consumption.getBody(2), prior);
  assert.equal(consumption.digestiveMassKg(2), 0.125);
  const activity = { kind: 'idle', status: 'succeeded' };
  const expected = advanceBiology(prior.physiology, 3600, activity);
  consumption.advanceIndividual(2, 3600, activity);
  assert.deepEqual(consumption.getBody(2).physiology, expected);
  assert.equal(feed(system, { sequence: 2 }).sequence, 2);
  assert.equal(drink(system, { sequence: 2 }).sequence, 2);
  conserve(inventory, initial);
});

test('real late split failure rolls back whole transfer, allocation, both cursors and physiology', () => {
  const original = PhysicalInventory.initialize([sugar(0.0625), sugar(0.25)]);
  const inventory = PhysicalInventory.restore({ ...original.snapshot(), nextSampleId: Number.MAX_SAFE_INTEGER });
  const system = { inventory, consumption: PhysicalConsumption.initialize(inventory, [WATER], [body()], undefined, opts()) };
  reject(system, () => feed(system), /Invalid inventory integer/);
  assert.equal(inventory.get(1).ownerId, FOOD);
  assert.equal(inventory.revision, 0);
  assert.equal(feed(system, { massKg: 0.0625 }).sequence, 1);
  assert.equal(inventory.get(1).ownerId, 'digestive-food:2');
});

test('explicit source and biological eligibility, distinct compartments and invalid materials fail closed', () => {
  assert.equal(digestiveFoodOwnerId(2), 'digestive-food:2');
  for (const id of [0, -1, 2.5, '2', NaN, Number.MAX_SAFE_INTEGER + 1]) assert.throws(() => digestiveFoodOwnerId(id));
  assert.throws(() => setup([], [body()], opts([nutrition(3)])), /Unregistered body/);
  assert.throws(() => setup([], [body()], opts([nutrition(), nutrition()])), /Duplicate nutrition/);
  assert.throws(() => setup([], [body()], opts([{ ...nutrition(), biologicalProfileId: 'unknown' }])), /biological/);
  assert.throws(() => setup([], [body()], opts([nutrition()], [{ sourceOwnerId: 'digestive-food:2', foodProfileId: F.id }])), /Invalid source/);
  assert.throws(() => setup([], [body()], opts([nutrition()], [{ sourceOwnerId: FOOD, foodProfileId: F.id }, { sourceOwnerId: FOOD, foodProfileId: F.id }])), /Duplicate food/);
  assert.throws(() => setup([water(0.125, 'digestive-food:2')]), /incompatible material/);
  assert.throws(() => setup([sugar(1, 'digestive-food:2')]), /exceeds capacity/);
  assert.throws(() => setup([sugar(0.1, 'digestive-food:2')]), /grid/);
  const system = setup([sugar(1, WATER), { ...wood, ownerId: FOOD }]);
  reject(system, () => feed(system, { sourceOwnerId: WATER }), /Unregistered food source/);
  reject(system, () => feed(system), /Insufficient food/);
  reject(system, () => feed(system, { foodProfileId: 'wood' }), /Unknown food/);
  reject(system, () => feed(system, { sourceOwnerId: 'waste-water:2' }), /Invalid source/);
});

test('numerical boundaries reject off-grid/invalid masses, relief and counters; zero relief retains matter', () => {
  const system = setup();
  for (const massKg of [0, -1, NaN, Infinity, 0.1, Q / 2, '0.125', Number.MAX_VALUE]) reject(system, () => feed(system, { massKg }));
  for (const sequence of [0, -1, 2, 1.5, Infinity, '1']) reject(system, () => feed(system, { sequence }));
  for (const cap of [0.1, -1, Infinity, '1']) assert.throws(() => setup([], [body()], opts([nutrition(2, cap)])));
  for (const rate of [-1, NaN, Infinity, '1', Number.MAX_VALUE]) assert.throws(() => setup([], [body()], opts([nutrition(2, 2, rate)])));
  const tiny = setup([sugar(1)], [body()], opts([nutrition(2, 1, Number.MIN_VALUE)]));
  reject(tiny, () => feed(tiny, { massKg: Q }), /Unrepresentable hunger/);
  const zero = setup([sugar(1)], [body()], opts([nutrition(2, 1, 0)]));
  assert.equal(feed(zero).hungerRelief, 0);
  assert.equal(zero.consumption.digestiveMassKg(2), 0.125);
  const saturated = setup([sugar(1)], [body()], opts([nutrition(2, 1, 16)]));
  assert.equal(feed(saturated).hungerRelief, 0.75);
  assert.equal(saturated.consumption.getBody(2).physiology.hunger, 0);
  const cap = Number.MAX_SAFE_INTEGER * Q;
  const extreme = setup([sugar(cap - Q, 'digestive-food:2'), sugar(2 * Q)], [body()], opts([nutrition(2, cap, 0)]));
  reject(extreme, () => feed(extreme, { massKg: 2 * Q }), /capacity/);
  assert.equal(feed(extreme, { massKg: Q }).digestiveMassKgAfter, cap);
});

test('paired snapshot restore validates nutrition metadata and joint revision bound; continuation deterministic', () => {
  const live = setup([sugar(0.5), water(1)], [body()], opts());
  feed(live);
  drink(live);
  const resumed = restore(save(live));
  assert.equal(save(resumed), save(live));
  reject(resumed, () => feed(resumed), /sequence/);
  reject(resumed, () => drink(resumed), /sequence/);
  const next = system => [feed(system, { sequence: 2 }), drink(system, { sequence: 2 })];
  assert.deepEqual(next(live), next(resumed));
  assert.equal(save(live), save(resumed));
  const data = JSON.parse(save(live));
  const n = data.consumption.nutrition;
  const state = n.individuals[0];
  const check = nutrition => assert.throws(() => PhysicalConsumption.restore(PhysicalInventory.restore(data.inventory), { ...data.consumption, nutrition }));
  check(null); check({ ...n, version: 2 }); check({ ...n, individuals: [state, state] });
  check({ ...n, individuals: [{ ...state, digestiveOwnerId: 'digestive-food:3' }] });
  check({ ...n, individuals: [{ ...state, lastFeedingSequence: 3 }] });
  check({ ...n, individuals: [{ ...state, lastFeedingSequence: -1 }] });
  check({ ...n, sources: [{ sourceOwnerId: FOOD, foodProfileId: 'wood' }] });
  assert.ok(Object.isFrozen(resumed.consumption.snapshot().nutrition.individuals[0]));
});

test('finite feeding demonstration reports actual adjacent mass and energy changes and deterministic replay', () => {
  function run() {
    const system = setup([sugar(0.125, FOOD, 15), sugar(0.25, FOOD, 35), water(0.5), wood],
      [body(2), body(3)], opts([nutrition(2), nutrition(3)]));
    const initial = totals(system.inventory);
    const rows = [];
    let maxErrorJ = 0;
    const attempts = [
      { agentId: 2, sequence: 1, massKg: 0.1875 },
      { agentId: 3, sequence: 1, massKg: 0.25 }, // insufficient
      { agentId: 3, sequence: 1, massKg: 0.125 },
      { agentId: 2, sequence: 2, massKg: 0.0625 },
      { agentId: 3, sequence: 2, massKg: 0.0625 }, // exhausted
    ];
    for (let i = 0; i < attempts.length; i++) {
      const before = save(system);
      let receipt;
      if (i === 1 || i === 4) {
        assert.throws(() => feed(system, attempts[i]), /Insufficient food/);
        assert.equal(save(system), before);
      } else receipt = feed(system, attempts[i]);
      maxErrorJ = Math.max(maxErrorJ, Math.abs(conserve(system.inventory, initial)));
      rows.push({ attempt: i + 1, agentId: attempts[i].agentId, status: receipt ? 'succeeded' : 'rejected',
        massKg: receipt?.massKg ?? 0, hungerRelief: receipt?.hungerRelief ?? 0,
        sourceKg: system.inventory.forOwner(FOOD).reduce((sum, s) => sum + s.massKg, 0),
        digestive2Kg: system.consumption.digestiveMassKg(2), digestive3Kg: system.consumption.digestiveMassKg(3),
        referenceGrossJ: receipt?.ingestedGrossCombustionEnergyJ ?? 0,
        metabolicEnergyCreditedJ: receipt?.metabolicEnergyCreditedJ ?? 0,
        revision: system.inventory.revision });
    }
    assert.equal(system.inventory.revision, 3);
    assert.equal(system.consumption.digestiveMassKg(2), 0.25);
    assert.equal(system.consumption.digestiveMassKg(3), 0.125);
    return { rows, initial, final: totals(system.inventory), maxErrorJ, snapshot: save(system) };
  }
  const result = run();
  assert.deepEqual(result, run());
  const { snapshot, ...report } = result;
  assert.equal(typeof snapshot, 'string');
  console.log('GAIA_PHYSICAL_NUTRITION ' + JSON.stringify(report));
});
