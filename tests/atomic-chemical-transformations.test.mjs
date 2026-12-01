import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { OXIDATION_MATERIAL_SPECIES, CARBON_OXIDATION, planReaction } from '../.sim-test/chemistry/index.js';
import { MATERIALS } from '../.sim-test/materials/index.js';
import { PhysicalConsumption } from '../.sim-test/biology/consumption/index.js';
import { inspectNutritionBoundary } from '../.sim-test/diagnostics/nutrition-audit.js';
import { inspectConsumptionBoundary } from '../.sim-test/diagnostics/consumption-audit.js';

const config = Object.freeze({
  graphiteOwnerId:'chemistry:graphite', oxygenOwnerId:'chemistry:oxygen',
  productOwnerId:'chemistry:products', heatAccountId:'chemistry:reference-heat',
  referencePressurePa:100000, capacityJ:2_000_000,
});
const graphite = (massKg=.024022, temperatureC=25, ownerId=config.graphiteOwnerId) =>
  ({materialId:'graphite',phase:'solid',massKg,temperatureC,ownerId});
const oxygen = (massKg=.031998, temperatureC=25, ownerId=config.oxygenOwnerId) =>
  ({materialId:'oxygen',phase:'gas',massKg,temperatureC,ownerId});
const wood = {materialId:'wood',phase:'solid',massKg:2,temperatureC:20,ownerId:'deposit:9'};
const setup = (samples=[graphite(),oxygen(),wood], c=config) => PhysicalInventory.initialize(samples,c);
const request = (inventory, patch={}) => ({kind:'carbon-oxidation',expectedRevision:inventory.revision,
  graphiteSampleId:1, oxygenSampleId:2, graphiteOwnerId:config.graphiteOwnerId,
  oxygenOwnerId:config.oxygenOwnerId, productOwnerId:config.productOwnerId,
  heatAccountId:config.heatAccountId, requestedExtentMol:2,...patch});
const near = (a,b,rel=1e-12) => assert.ok(Math.abs(a-b)<=rel*Math.max(Math.abs(a),Math.abs(b)),`${a} != ${b}`);
function unchanged(inventory, f, pattern) {
  const before=inventory.snapshot();
  const owners=[...new Set([...before.samples.map(s=>s.ownerId),config.productOwnerId])];
  const views=owners.map(o=>inventory.forOwner(o));
  assert.throws(f,pattern);
  assert.deepEqual(inventory.snapshot(),before);
  assert.deepEqual(owners.map(o=>inventory.forOwner(o)),views);
}
function indexCheck(inventory) {
  const s=inventory.snapshot();
  for(const o of new Set([...s.samples.map(x=>x.ownerId),config.graphiteOwnerId,config.oxygenOwnerId,config.productOwnerId])) {
    assert.deepEqual(inventory.forOwner(o),s.samples.filter(x=>x.ownerId===o));
  }
  for(const x of s.samples) assert.equal(inventory.get(x.sampleId),x);
}
// Independent accounting of actual persistent records, not reaction receipts or
// the production planner. Pure reference enthalpy convention at 25 C.
function ledger(s) {
  let mass=0,C=0,H=0,O=0,formationJ=0,legacySensibleJ=0;
  for(const x of s.samples) {
    mass+=x.massKg;
    switch(x.materialId) {
      case 'graphite': C+=x.massKg/.012011;legacySensibleJ+=x.massKg*710*298.15;break;
      case 'oxygen': O+=2*x.massKg/.031998;legacySensibleJ+=x.massKg*918*298.15;break;
      case 'carbon-dioxide': {
        const n=x.massKg/.044009;C+=n;O+=2*n;formationJ-=393510*n;
        legacySensibleJ+=x.massKg*844*298.15;break;
      }
      case 'wood': assert.deepEqual({...x,sampleId:undefined},{...wood,sampleId:undefined});break;
      default: assert.fail('unsupported fixture material');
    }
  }
  const received=s.referenceChemistry?.receivedJ??0;
  return {mass,C,H,O,formationJ,received,legacySensibleJ,referenceTotalJ:formationJ+received};
}

test('pure physical mapping uses only the three new phase-specific materials',()=>{
  assert.deepEqual(OXIDATION_MATERIAL_SPECIES,{graphite:'carbon-graphite',oxygen:'oxygen','carbon-dioxide':'carbon-dioxide'});
  assert.ok(Object.isFrozen(OXIDATION_MATERIAL_SPECIES));
  assert.equal(MATERIALS.graphite.phase,'solid');
  assert.equal(MATERIALS.oxygen.phase,'gas');
  assert.equal(MATERIALS['carbon-dioxide'].phase,'gas');
  assert.equal(CARBON_OXIDATION.deltaEnthalpyJPerMolExtent,-393510);
  assert.equal(planReaction(CARBON_OXIDATION,[{speciesId:'carbon-graphite',amountMol:1},{speciesId:'oxygen',amountMol:1}],1).referenceEnergyReleaseJ,393510);
});

test('atomic oxygen-limited oxidation preserves remainder, retires exhausted ID and creates CO2 with explicit owner',()=>{
  const inventory=setup(), before=inventory.snapshot(), old=ledger(before);
  const r=inventory.transformCarbon(request(inventory));
  const after=inventory.snapshot(), next=ledger(after);
  assert.equal(r.plan.extentMol,1);
  assert.deepEqual(r.plan.limitingReactants,['oxygen']);
  assert.equal(after.revision,1);assert.equal(after.nextSampleId,5);
  assert.deepEqual(r.createdIds,[4]);assert.deepEqual(r.retiredIds,[2]);
  assert.equal(inventory.get(2),undefined);assert.deepEqual(inventory.get(1),{...before.samples[0],massKg:.012011});
  assert.equal(inventory.get(3),before.samples[2]);assert.equal(inventory.get(4),r.product);
  assert.deepEqual(r.product,{sampleId:4,ownerId:config.productOwnerId,materialId:'carbon-dioxide',phase:'gas',massKg:.044009,temperatureC:25});
  assert.deepEqual(r.movements.map(m=>[m.sampleId,m.consumedMassKg,m.remainingMassKg]),[[1,.012011,.012011],[2,.031998,0]]);
  assert.equal(r.referenceHeatReceivedJ,393510);
  assert.equal(after.referenceChemistry.receivedJ,393510);
  assert.equal(before.referenceChemistry.receivedJ,0);
  near(old.mass,next.mass);near(old.C,next.C);near(old.H,next.H);near(old.O,next.O);
  assert.equal(next.referenceTotalJ,old.referenceTotalJ);
  near(r.legacySensibleEnergyChangeJ,next.legacySensibleJ-old.legacySensibleJ);
  assert.notEqual(r.legacySensibleEnergyChangeJ,0);
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.product)&&Object.isFrozen(r.movements)&&Object.isFrozen(r.nextAccount)&&r.movements.every(Object.isFrozen));
  indexCheck(inventory);
  console.log('GAIA_ATOMIC_OXIDATION',JSON.stringify({before,after,receipt:r,independentBefore:old,independentAfter:next,
    massResidualKg:next.mass-old.mass,elementResidualMol:[next.C-old.C,next.H-old.H,next.O-old.O],referenceLedgerResidualJ:next.referenceTotalJ-old.referenceTotalJ}));
});

test('graphite-limited oxidation and exact two-reactant retirement',()=>{
  for(const [c,o,limiting,retired] of [[.012011,.063996,['carbon-graphite'],[1]],[.012011,.031998,['carbon-graphite','oxygen'],[1,2]]]) {
    const inventory=setup([graphite(c),oxygen(o)]);
    const before=ledger(inventory.snapshot());
    const r=inventory.transformCarbon(request(inventory));
    assert.deepEqual(r.plan.limitingReactants,limiting);
    assert.deepEqual(r.retiredIds,retired);
    assert.equal(r.product.sampleId,3);
    assert.equal(r.product.massKg,.044009);
    const after=ledger(inventory.snapshot());
    near(before.mass,after.mass);near(before.C,after.C);near(before.O,after.O);
    assert.equal(after.referenceTotalJ,before.referenceTotalJ);
    indexCheck(inventory);
  }
});

test('reference account is opt-in, finite, bound to dedicated registered owners and cannot be topped up by a request',()=>{
  const disabled=PhysicalInventory.initialize([graphite(),oxygen()]);
  assert.equal(Object.hasOwn(disabled.snapshot(),'referenceChemistry'),false);
  unchanged(disabled,()=>disabled.transformCarbon(request(disabled)),/not enabled/);
  for(const patch of [{capacityJ:0},{capacityJ:Infinity},{capacityJ:NaN},{referencePressurePa:101325},
    {graphiteOwnerId:'digestive-food:1'},{productOwnerId:config.graphiteOwnerId},{heatAccountId:'bad'}]) {
    assert.throws(()=>setup([], {...config,...patch}));
  }
  const limited=setup([graphite(),oxygen()],{...config,capacityJ:393509});
  unchanged(limited,()=>limited.transformCarbon(request(limited,{capacityJ:1e9,receivedJ:0})),/capacity/);
  const exact=setup([graphite(),oxygen()],{...config,capacityJ:393510});
  assert.equal(exact.transformCarbon(request(exact)).nextAccount.receivedJ,393510);
});

test('authorization, stale revision, retired IDs and reference temperature reject without mutation',()=>{
  const inventory=setup();
  for(const patch of [{expectedRevision:1},{graphiteSampleId:2},{graphiteSampleId:99},{oxygenSampleId:1},
    {graphiteOwnerId:'chemistry:other'},{oxygenOwnerId:'chemistry:other'},{productOwnerId:'digestive-food:1'},
    {heatAccountId:'chemistry:other'},{kind:'sucrose-hydrolysis-aqueous'},{requestedExtentMol:0},
    {requestedExtentMol:-1},{requestedExtentMol:NaN},{requestedExtentMol:Infinity},{requestedExtentMol:'1'},
    {requestedExtentMol:Number.MIN_VALUE}]) unchanged(inventory,()=>inventory.transformCarbon(request(inventory,patch)));
  const wrongOwner=setup([graphite(.024022,25,'chemistry:other'),oxygen()]);
  unchanged(wrongOwner,()=>wrongOwner.transformCarbon(request(wrongOwner)));
  const hot=setup([graphite(.024022,25.001),oxygen()]);
  unchanged(hot,()=>hot.transformCarbon(request(hot)));
  const original=request(inventory); inventory.transformCarbon(original);
  unchanged(inventory,()=>inventory.transformCarbon(original),/Stale/);
  unchanged(inventory,()=>inventory.transformCarbon(request(inventory)),/retired/);
});

test('heterogeneous carbon and crystalline sucrose cannot masquerade as graphite; arbitrary operations reject',()=>{
  for(const materialId of ['wood','charcoal','sucrose','carbon-dioxide']) {
    const inventory=setup([{...graphite(),materialId,phase:MATERIALS[materialId].phase},oxygen()]);
    unchanged(inventory,()=>inventory.transformCarbon(request(inventory)),/incompatible/);
  }
  const inventory=setup();
  for(const op of [{kind:'delete',sampleId:1},{kind:'replace',sampleId:1,materialId:'carbon-dioxide'},
    {kind:'carbon-oxidation',...request(inventory)},{kind:'heat-credit',amountJ:1}]) {
    unchanged(inventory,()=>inventory.transact(inventory.revision,[op]),/Unsupported/);
  }
  const r=inventory.transformCarbon(request(inventory,{productMassKg:999,chemicalEnthalpyChangeJ:0,referenceHeatReceivedJ:0}));
  assert.equal(r.product.massKg,.044009);assert.equal(r.referenceHeatReceivedJ,393510);
});

test('late allocator exhaustion and stale owner moves roll back chemistry, indexes and account',()=>{
  const inventory=setup();
  const exhausted=PhysicalInventory.restore({...inventory.snapshot(),nextSampleId:Number.MAX_SAFE_INTEGER});
  unchanged(exhausted,()=>exhausted.transformCarbon(request(exhausted)),/Invalid inventory integer/);
  const revision=PhysicalInventory.restore({...inventory.snapshot(),revision:Number.MAX_SAFE_INTEGER});
  unchanged(revision,()=>revision.transformCarbon(request(revision)),/Invalid inventory integer/);
  const old=request(inventory);
  inventory.transact(0,[{kind:'transfer',sampleId:2,fromOwnerId:config.oxygenOwnerId,toOwnerId:'chemistry:other'}]);
  unchanged(inventory,()=>inventory.transformCarbon(old),/Stale/);
  unchanged(inventory,()=>inventory.transformCarbon(request(inventory)),/incompatible/);
  assert.equal(inventory.snapshot().referenceChemistry.receivedJ,0);
});

test('deterministic JSON restore, partial remainders and ordinary transactions preserve account',()=>{
  const inventory=setup([graphite(.024022),oxygen(.063996)]);
  const first=inventory.transformCarbon(request(inventory,{requestedExtentMol:.5}));
  assert.deepEqual(first.retiredIds,[]);
  const snapshot=JSON.parse(JSON.stringify(inventory.snapshot()));
  const copy=PhysicalInventory.restore(snapshot);
  assert.deepEqual(copy.snapshot(),inventory.snapshot());
  const a=inventory.transformCarbon(request(inventory,{requestedExtentMol:.75}));
  const b=copy.transformCarbon(request(copy,{requestedExtentMol:.75}));
  assert.deepEqual(a,b);assert.deepEqual(inventory.snapshot(),copy.snapshot());
  assert.equal(a.nextAccount.receivedJ,491887.5);
  const account=inventory.snapshot().referenceChemistry;
  inventory.transact(inventory.revision,[{kind:'transfer',sampleId:a.product.sampleId,fromOwnerId:config.productOwnerId,toOwnerId:'chemistry:storage'}]);
  assert.deepEqual(inventory.snapshot().referenceChemistry,account);
  indexCheck(inventory);indexCheck(copy);
  for(const patch of [{receivedJ:-1},{receivedJ:Infinity},{receivedJ:config.capacityJ+1},{referencePressurePa:0},
    {productOwnerId:'body-water:1'}]) assert.throws(()=>PhysicalInventory.restore({...snapshot,referenceChemistry:{...snapshot.referenceChemistry,...patch}}));
  assert.throws(()=>PhysicalInventory.restore({...setup().snapshot(),referenceChemistry:{...config,receivedJ:1}}),/Unbacked/);
});

test('unrepresentable mass and heat movements reject rather than round to a consumption grid',()=>{
  const tiny=setup([graphite(1e-300),oxygen()]);
  unchanged(tiny,()=>tiny.transformCarbon(request(tiny)));
  const huge=setup([graphite(1e20),oxygen()]);
  unchanged(huge,()=>huge.transformCarbon(request(huge)));
  const inventory=setup();
  const r=inventory.transformCarbon(request(inventory,{requestedExtentMol:.125}));
  assert.equal(r.product.massKg,.005501125);
  assert.notEqual(r.product.massKg*1024,Math.round(r.product.massKg*1024));
  assert.equal(r.referenceHeatReceivedJ,49188.75);
});

test('existing six-material nutrition and five-material consumption audits reject actual new materials',()=>{
  const inventory=PhysicalInventory.initialize([graphite()]);
  const consumption=PhysicalConsumption.initialize(inventory,[],[]);
  const boundary={inventory:inventory.snapshot(),consumption:consumption.snapshot()};
  const registry={owners:[{ownerId:config.graphiteOwnerId,roles:['other']}]};
  assert.throws(()=>inspectNutritionBoundary(boundary,registry),/invalid sample\/owner/);
  assert.throws(()=>inspectConsumptionBoundary(boundary,{owners:[{ownerId:config.graphiteOwnerId,role:'other'}]}),/invalid sample/);
  const enabled=setup([],config);
  const c=PhysicalConsumption.initialize(enabled,[],[]);
  assert.throws(()=>inspectNutritionBoundary({inventory:enabled.snapshot(),consumption:c.snapshot()},{owners:[]}),/unsupported reference chemistry/);
});
