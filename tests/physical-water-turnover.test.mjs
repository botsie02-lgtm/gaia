import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { sensibleEnergyJ } from '../.sim-test/thermal/index.js';
import { createBiologicalState, advanceBiology } from '../.sim-test/biology/index.js';
import {
  PhysicalConsumption, bodyWaterOwnerId, wasteWaterOwnerId,
  CONSUMPTION_MASS_QUANTUM_KG as Q, TURNOVER_CARRY_DENOMINATOR as D,
} from '../.sim-test/biology/consumption/index.js';

const SOURCE = 'hub:1', WASTE = 'waste-water:10', OTHER_WASTE = 'waste-water:11';
const HOUR = 3_600_000;
const water = (massKg, ownerId = SOURCE, temperatureC = 20) =>
  ({ materialId: 'water', phase: 'liquid', massKg, ownerId, temperatureC });
const wood = (massKg, ownerId = 'structure:5') =>
  ({ materialId: 'wood', phase: 'solid', massKg, ownerId, temperatureC: 30 });
const body = (agentId = 2, capacityKg = 1) => ({
  agentId, config: { capacityKg, thirstReliefPerKg: 0.5 },
  physiology: createBiologicalState({ hunger: 0.1, thirst: 0.75, fatigue: 0.2, condition: 0.9 }),
});
const registration = (agentId = 2, lossMilligramsPerHour = 250_000, wasteOwnerId = WASTE) =>
  ({ agentId, lossMilligramsPerHour, wasteOwnerId });
const options = (individuals = [registration()], wasteOwners = [WASTE]) => ({ wasteOwners, individuals });
function setup(samples = [water(2)], bodies = [body()], turnover = options(), sources = [SOURCE]) {
  const inventory = PhysicalInventory.initialize(samples);
  return { inventory, consumption: PhysicalConsumption.initialize(inventory, sources, bodies, turnover) };
}
function save({ inventory, consumption }) {
  return JSON.stringify({ inventory: inventory.snapshot(), consumption: consumption.snapshot() });
}
function restore(json) {
  const data = JSON.parse(json);
  const inventory = PhysicalInventory.restore(data.inventory);
  return { inventory, consumption: PhysicalConsumption.restore(inventory, data.consumption) };
}
function interval(system, startMs, endMs, agentId = 2, overrides = {}) {
  return system.consumption.advanceWaterTurnover({
    agentId, startMs, endMs, expectedInventoryRevision: system.inventory.revision, ...overrides,
  });
}
function drink(system, sequence, massKg = 0.5, agentId = 2, overrides = {}) {
  return system.consumption.drink({
    kind: 'drink', materialId: 'water', phase: 'liquid', agentId,
    sourceOwnerId: SOURCE, expectedInventoryRevision: system.inventory.revision,
    sequence, massKg, ...overrides,
  });
}
function reject(system, execute, pattern) {
  const before = save(system);
  assert.throws(execute, pattern);
  assert.equal(save(system), before);
}
function totals(inventory) {
  const masses = {};
  let energy = 0, correction = 0;
  for (const sample of inventory.snapshot().samples) {
    masses[sample.materialId] = (masses[sample.materialId] ?? 0) + sample.massKg;
    const y = sensibleEnergyJ(sample) - correction;
    const next = energy + y;
    correction = (next - energy) - y;
    energy = next;
  }
  return { masses, energy };
}
function conserved(inventory, before) {
  const after = totals(inventory);
  assert.deepEqual(after.masses, before.masses);
  assert.ok(Math.abs(after.energy - before.energy) <= 1e-12 * Math.max(1, before.energy));
  return after.energy - before.energy;
}

test('turnover is opt-in, legacy snapshots and drinking remain unchanged', () => {
  const inventory = PhysicalInventory.initialize([water(1)]);
  const consumption = PhysicalConsumption.initialize(inventory, [SOURCE], [body()]);
  assert.deepEqual(Object.keys(consumption.snapshot()), ['version', 'inventoryRevision', 'sourceOwners', 'bodies']);
  const system = { inventory, consumption };
  reject(system, () => interval(system, 0, HOUR), /not registered/);
  assert.equal(drink(system, 1).massKg, 0.5);
  const restored = restore(save(system));
  assert.equal(save(restored), save(system));
  assert.equal(restored.consumption.getBody(2).lastSequence, 1);
});

test('partial physical loss preserves phase, temperature, original remainder ID and physiology', () => {
  const system = setup([water(1, 'body-water:2', 35), wood(2)]);
  const { inventory, consumption } = system;
  const initial = totals(inventory);
  const prior = consumption.getBody(2);
  const receipt = interval(system, 0, HOUR);
  assert.equal(receipt.massKg, 0.25);
  assert.equal(receipt.bodyMassKgAfter, 0.75);
  assert.equal(receipt.wasteMassKgAfter, 0.25);
  assert.equal(receipt.inventoryRevision, 1);
  assert.deepEqual(receipt.movements, [{ sourceSampleId: 1, transferredSampleId: 3, massKg: 0.25 }]);
  assert.deepEqual(inventory.get(1), { ...water(0.75, 'body-water:2', 35), sampleId: 1 });
  assert.deepEqual(inventory.get(3), { ...water(0.25, WASTE, 35), sampleId: 3 });
  assert.equal(consumption.getBody(2), prior);
  assert.equal(consumption.getWaterTurnover(2).throughMs, HOUR);
  assert.equal(consumption.getWaterTurnover(2).carryNumerator, 0);
  assert.ok(Object.isFrozen(receipt) && Object.isFrozen(receipt.movements) && Object.isFrozen(receipt.movements[0]));
  conserved(inventory, initial);
});

test('multi-sample loss uses stable IDs, moves whole samples and splits only the final sample', () => {
  const system = setup([water(0.125, 'body-water:2', 12), water(0.5, 'body-water:2', 42),
    water(0.25, WASTE, 25)], [body()], options([registration(2, 375_000)]));
  const before = totals(system.inventory);
  const receipt = interval(system, 0, HOUR);
  assert.deepEqual(receipt.movements, [
    { sourceSampleId: 1, transferredSampleId: 1, massKg: 0.125 },
    { sourceSampleId: 2, transferredSampleId: 4, massKg: 0.25 },
  ]);
  assert.deepEqual(system.inventory.forOwner(WASTE).map(s => [s.sampleId, s.massKg, s.temperatureC]),
    [[1, 0.125, 12], [3, 0.25, 25], [4, 0.25, 42]]);
  assert.deepEqual(system.inventory.get(2), { ...water(0.25, 'body-water:2', 42), sampleId: 2 });
  assert.equal(receipt.wasteMassKgAfter, 0.625);
  conserved(system.inventory, before);
});

test('fractional loss accumulates exactly, with no inventory revision until one quantum', () => {
  const system = setup([water(0.25, 'body-water:2')], [body()], options([registration(2, 125_000)]));
  const before = totals(system.inventory);
  const oldBody = system.consumption.getBody(2);
  for (let i = 1; i <= 3; i++) {
    const receipt = interval(system, (i - 1) * 9375, i * 9375);
    assert.equal(receipt.massKg, i === 3 ? Q : 0);
    assert.equal(receipt.carryNumerator, i === 3 ? 0 : i * D / 3);
    assert.equal(system.inventory.revision, i === 3 ? 1 : 0);
    assert.equal(system.consumption.getBody(2), oldBody);
    conserved(system.inventory, before);
  }
  assert.equal(system.consumption.reservoirMassKg(2), 0.25 - Q);
  const whole = setup([water(0.25, 'body-water:2')], [body()], options([registration(2, 125_000)]));
  interval(whole, 0, 28125);
  assert.equal(save(whole), save(system));
});

test('non-binary rate and long subdivided intervals yield exact mass/carry without drift', () => {
  const a = setup([water(1, 'body-water:2')], [body()], options([registration(2, 123_457)]));
  const b = restore(save(a));
  for (let i = 0; i < 3600; i++) interval(a, i * 1000, (i + 1) * 1000);
  const receipt = interval(b, 0, HOUR);
  const count = Math.floor(123_457 * 1024 / 1_000_000);
  assert.equal(receipt.massKg, count * Q);
  assert.equal(a.consumption.wasteMassKg(WASTE), b.consumption.wasteMassKg(WASTE));
  assert.deepEqual(a.consumption.getWaterTurnover(2), b.consumption.getWaterTurnover(2));
  // Sample fragmentation/revisions can differ when physical commits are subdivided.
  assert.equal(a.consumption.reservoirMassKg(2), 1 - count * Q);
  conserved(a.inventory, totals(b.inventory));
});

test('empty/depleted reservoirs do not accrue loss debt or consume future drinking water early', () => {
  const system = setup([water(1), water(Q, 'body-water:2')], [body()], options([registration(2, 125_000)]));
  const a = interval(system, 0, 9375);
  assert.equal(a.carryNumerator, D / 3);
  const b = interval(system, 9375, HOUR);
  assert.equal(b.massKg, Q);
  assert.equal(b.limitedByAvailableWater, true);
  assert.equal(b.carryNumerator, 0);
  const revision = system.inventory.revision;
  const c = interval(system, HOUR, 2 * HOUR);
  assert.equal(c.massKg, 0);
  assert.equal(c.limitedByAvailableWater, true);
  assert.equal(c.carryNumerator, 0);
  assert.equal(c.inventoryRevision, revision);
  drink(system, 1);
  const d = interval(system, 2 * HOUR, 2 * HOUR + 9375);
  assert.equal(d.massKg, 0);
  assert.equal(d.carryNumerator, D / 3);
  assert.equal(system.consumption.reservoirMassKg(2), 0.5);
});

test('zero rate and empty interval movement still commit a replay-safe time cursor', () => {
  const system = setup([water(1, 'body-water:2')], [body()], options([registration(2, 0)]));
  const receipt = interval(system, 0, HOUR);
  assert.equal(receipt.massKg, 0);
  assert.equal(receipt.inventoryRevision, 0);
  assert.equal(receipt.limitedByAvailableWater, false);
  assert.equal(receipt.carryNumerator, 0);
  reject(system, () => interval(system, 0, HOUR), /interval/);
  reject(system, () => interval(system, HOUR + 1, 2 * HOUR), /interval/);
  reject(system, () => interval(system, HOUR, HOUR), /interval/);
  assert.equal(interval(system, HOUR, 2 * HOUR).massKg, 0);
});

test('duplicate interval, overlaps, gaps, stale revision and old drinking sequences reject atomically', () => {
  const system = setup();
  drink(system, 1);
  const receipt = interval(system, 0, HOUR);
  reject(system, () => system.consumption.advanceWaterTurnover(receipt), /revision|interval/);
  reject(system, () => interval(system, 0, HOUR), /interval/);
  reject(system, () => interval(system, HOUR - 1, 2 * HOUR), /interval/);
  reject(system, () => interval(system, HOUR + 1, 2 * HOUR), /interval/);
  reject(system, () => interval(system, HOUR, 2 * HOUR, 2, { expectedInventoryRevision: 0 }), /Stale/);
  reject(system, () => drink(system, 1), /sequence/);
  assert.equal(drink(system, 2).sequence, 2);
  assert.equal(system.consumption.getWaterTurnover(2).throughMs, HOUR);
});

test('multiple individuals have independent time/carry/rates and share explicitly registered waste safely', () => {
  const system = setup([water(0.5, 'body-water:2', 10), water(0.5, 'body-water:3', 60),
    water(0.5, 'body-water:4', 20)], [body(2), body(3), body(4)],
    options([registration(2, 125_000), registration(3, 250_000), registration(4, 500_000, OTHER_WASTE)],
      [OTHER_WASTE, WASTE]));
  const before = totals(system.inventory);
  const untouched = system.consumption.getBody(3);
  interval(system, 0, HOUR, 2);
  assert.equal(system.consumption.getWaterTurnover(3).throughMs, 0);
  assert.equal(system.consumption.getBody(3), untouched);
  interval(system, 0, HOUR, 3);
  interval(system, 0, HOUR, 4);
  assert.equal(system.consumption.wasteMassKg(WASTE), 0.375);
  assert.equal(system.consumption.wasteMassKg(OTHER_WASTE), 0.5);
  assert.equal(system.consumption.reservoirMassKg(2), 0.375);
  assert.equal(system.consumption.reservoirMassKg(3), 0.25);
  assert.equal(system.consumption.reservoirMassKg(4), 0);
  assert.equal(system.consumption.getBody(3), untouched);
  conserved(system.inventory, before);
});

test('real staged split failure rolls back loss, waste transfer, allocation and fractional cursor', () => {
  const original = PhysicalInventory.initialize([water(0.125, 'body-water:2'), water(0.5, 'body-water:2')]);
  const inventory = PhysicalInventory.restore({ ...original.snapshot(), nextSampleId: Number.MAX_SAFE_INTEGER });
  const system = { inventory, consumption: PhysicalConsumption.initialize(inventory, [SOURCE], [body()],
    options([registration(2, 125_000)])) };
  interval(system, 0, 9375); // nonzero carry
  // .25 kg demand: first whole transfer stages, then the partial split fails.
  reject(system, () => interval(system, 9375, 2 * HOUR), /Invalid inventory integer/);
  assert.equal(system.consumption.getWaterTurnover(2).carryNumerator, D / 3);
  assert.equal(inventory.get(1).ownerId, 'body-water:2');
  assert.equal(inventory.revision, 0);
  // Retry the same failed boundary, with a shorter interval that moves only a whole sample.
  assert.equal(interval(system, 9375, HOUR).massKg, 0.125);
  assert.equal(inventory.get(1).ownerId, WASTE);
});

test('paired restore retains fractional carry, cursor, config and drinking sequences', () => {
  const live = setup([water(2)], [body()], options([registration(2, 125_000)]));
  drink(live, 1);
  interval(live, 0, 9375);
  const resumed = restore(save(live));
  assert.equal(save(resumed), save(live));
  reject(resumed, () => interval(resumed, 0, 9375), /interval/);
  reject(resumed, () => drink(resumed, 1), /sequence/);
  const continueRun = system => [
    interval(system, 9375, 18750),
    interval(system, 18750, 28125),
    drink(system, 2, 0.25),
    interval(system, 28125, HOUR),
  ];
  assert.deepEqual(continueRun(live), continueRun(resumed));
  assert.equal(save(live), save(resumed));
  const snapshot = resumed.consumption.snapshot().waterTurnover;
  assert.ok(Object.isFrozen(snapshot) && Object.isFrozen(snapshot.individuals) &&
    Object.isFrozen(snapshot.wasteOwners) && Object.isFrozen(snapshot.individuals[0]));
});

test('registration and ownership reject aliases, unknown bodies, nonwater waste and potable waste use', () => {
  for (const id of [0, -1, NaN, 1.5, '1', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => wasteWaterOwnerId(id));
  }
  assert.equal(wasteWaterOwnerId(10), WASTE);
  for (const invalid of ['hub:1', 'body-water:2', 'waste-water:01', 'waste-water:9007199254740992', null]) {
    assert.throws(() => setup([], [body()], options([], [invalid])));
  }
  assert.throws(() => setup([], [body()], options([], [WASTE, WASTE])), /Duplicate waste/);
  assert.throws(() => setup([], [body()], options([registration(3)])), /Unregistered body/);
  assert.throws(() => setup([], [body()], options([registration(2, 0, OTHER_WASTE)])), /Unregistered waste/);
  assert.throws(() => setup([], [body()], options([registration(), registration()])), /Duplicate turnover/);
  assert.throws(() => setup([wood(1, WASTE)]), /incompatible material/);
  assert.throws(() => setup([water(0.1, WASTE)]), /grid/);
  assert.throws(() => setup([], [body()], options(), [WASTE]), /Invalid source/);
  const system = setup([water(1, WASTE)]);
  reject(system, () => drink(system, 1, Q, 2, { sourceOwnerId: WASTE }), /Invalid source/);
  assert.throws(() => system.consumption.wasteMassKg(OTHER_WASTE), /Unregistered waste/);
  reject(system, () => interval(system, 0, HOUR, 99), /Unregistered body/);
});

test('configuration, time and numerical extremes fail closed or clamp to actual water', () => {
  for (const rate of [-1, 1.5, Infinity, NaN, '1', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => setup([], [body()], options([registration(2, rate)])));
  }
  const system = setup([water(Q, 'body-water:2')], [body()], options([registration(2, Number.MAX_SAFE_INTEGER)]));
  for (const end of [0, -1, 0.1, NaN, Infinity, '1', Number.MAX_SAFE_INTEGER + 1]) {
    reject(system, () => interval(system, 0, end));
  }
  const receipt = interval(system, 0, Number.MAX_SAFE_INTEGER);
  assert.equal(receipt.massKg, Q);
  assert.equal(receipt.limitedByAvailableWater, true);
  assert.equal(receipt.carryNumerator, 0);
  reject(system, () => interval(system, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1));
  const cap = Number.MAX_SAFE_INTEGER * Q;
  const fullWaste = setup([water(cap, WASTE), water(Q, 'body-water:2')]);
  reject(fullWaste, () => interval(fullWaste, 0, HOUR), /numerical capacity/);
  const initial = PhysicalInventory.initialize([water(0.5, 'body-water:2')]);
  const inventory = PhysicalInventory.restore({ ...initial.snapshot(), revision: Number.MAX_SAFE_INTEGER });
  const exhausted = { inventory, consumption: PhysicalConsumption.initialize(inventory, [SOURCE], [body()], options()) };
  reject(exhausted, () => interval(exhausted, 0, HOUR), /next inventory revision/);
});

test('malformed turnover snapshot rejects invalid carry, owners, duplicate bodies and mismatched revision', () => {
  const live = setup([water(0.5, 'body-water:2')]);
  interval(live, 0, 1);
  const data = JSON.parse(save(live));
  const original = data.consumption.waterTurnover;
  const state = original.individuals[0];
  const check = turnover => assert.throws(() => PhysicalConsumption.restore(
    PhysicalInventory.restore(data.inventory), { ...data.consumption, waterTurnover: turnover }));
  for (const overrides of [{ carryNumerator: D }, { carryNumerator: -1 }, { carryNumerator: 0.5 },
    { throughMs: 0 }, { throughMs: -1 }, { throughMs: 1.5 }, { lossMilligramsPerHour: 0 },
    { wasteOwnerId: OTHER_WASTE }, { agentId: 999 }]) {
    check({ ...original, individuals: [{ ...state, ...overrides }] });
  }
  check(null);
  check({ ...original, individuals: [state, state] });
  check({ ...original, wasteOwners: [WASTE, WASTE] });
  assert.throws(() => PhysicalConsumption.restore(PhysicalInventory.restore(data.inventory),
    { ...data.consumption, inventoryRevision: 1 }), /Incompatible/);
  const empty = setup([]);
  const emptyData = JSON.parse(save(empty));
  assert.throws(() => PhysicalConsumption.restore(PhysicalInventory.restore(emptyData.inventory),
    { ...emptyData.consumption, waterTurnover: { wasteOwners: [WASTE],
      individuals: [{ ...state, throughMs: 1, carryNumerator: 1 }] } }), /Empty reservoir/);
});

test('repeated finite drinking/loss cycles free capacity, preserve physiology authority and conserve matter', () => {
  const run = () => {
    const system = setup([water(1, SOURCE, 12), water(1, SOURCE, 42), wood(2)],
      [body(2, 0.5)], options([registration(2, 500_000)]));
    const { inventory, consumption } = system;
    const before = totals(inventory);
    const rows = [];
    let maxErrorJ = 0;
    for (let cycle = 1; cycle <= 4; cycle++) {
      const committed = drink(system, cycle);
      reject(system, () => drink(system, cycle + 1), /capacity/);
      const pre = consumption.getBody(2);
      const loss = interval(system, (cycle - 1) * HOUR, cycle * HOUR);
      assert.equal(loss.massKg, 0.5);
      assert.equal(consumption.getBody(2), pre);
      assert.equal(pre.lastSequence, cycle);
      assert.equal(consumption.reservoirMassKg(2), 0);
      assert.equal(consumption.wasteMassKg(WASTE), cycle * 0.5);
      const activity = { kind: 'idle', status: 'succeeded' };
      const expected = advanceBiology(pre.physiology, 3600, activity);
      consumption.advanceIndividual(2, 3600, activity);
      assert.deepEqual(consumption.getBody(2).physiology, expected);
      maxErrorJ = Math.max(maxErrorJ, Math.abs(conserved(inventory, before)));
      rows.push({ cycle, drankKg: committed.massKg, lostKg: loss.massKg,
        sourceKg: inventory.forOwner(SOURCE).reduce((sum, s) => sum + s.massKg, 0),
        bodyKg: consumption.reservoirMassKg(2), wasteKg: consumption.wasteMassKg(WASTE),
        thirstAfterDrink: committed.physiology.thirst,
        thirstAfterTime: consumption.getBody(2).physiology.thirst,
        revision: inventory.revision });
    }
    reject(system, () => drink(system, 5), /Insufficient liquid water/);
    assert.equal(inventory.revision, 8);
    assert.equal(consumption.getBody(2).lastSequence, 4);
    assert.equal(consumption.getWaterTurnover(2).throughMs, 4 * HOUR);
    assert.equal(inventory.forOwner(WASTE).length, 4);
    return { rows, maxErrorJ, initial: before, final: totals(inventory), snapshot: save(system) };
  };
  const result = run();
  assert.deepEqual(result, run());
  console.log('GAIA_WATER_TURNOVER ' + JSON.stringify({
    rows: result.rows, maxErrorJ: result.maxErrorJ, initial: result.initial, final: result.final,
  }));
});
