import test from 'node:test';
import assert from 'node:assert/strict';
import { PhysicalInventory } from '../.sim-test/inventory/index.js';
import { PhysicalConsumption } from '../.sim-test/biology/consumption/index.js';
import { auditTurnoverBoundary, inspectTurnoverBoundary } from '../.sim-test/diagnostics/turnover-audit.js';
import { H,Q,SOURCE,WASTE,OTHER,water,body,reg,setup,capture,restore,loss,drink,fourCycles } from '../scripts/benchmark-turnover.mjs';

test('four finite drinking/loss cycles independently reconcile all adjacent boundaries',()=>{
 const a=fourCycles(),b=fourCycles();assert.deepEqual(a,b);
 assert.deepEqual(a.rows.map(r=>[r.potableKg,r.bodyKg,r.wasteKg,r.revision]),[[1.5,0,.5,2],[1,0,1,4],[.5,0,1.5,6],[0,0,2,8]]);
 assert.equal(a.final.totalMassKg,4);assert.equal(a.final.wasteWaterKg,2);
 const {state,...row}=a;console.log('GAIA_TURNOVER_AUDIT '+JSON.stringify(row));
});
test('fractional intervals, replay, stale revision, empty reservoir and no carried debt',()=>{
 const s=setup([water(1),water(Q,'body-water:2')],[body()],[reg(2,125000)]);
 const a=loss(s,0,9375);assert.equal(a.receipt.massKg,0);assert.equal(a.receipt.carryNumerator,1200000000000);
 loss(s,0,9375,2,{},/interval/);
 loss(s,9375,18750,2,{expectedInventoryRevision:1},/Stale/);
 const b=loss(s,9375,18750);assert.equal(b.receipt.carryNumerator,2400000000000);
 const c=loss(s,18750,28125);assert.equal(c.receipt.massKg,Q);assert.equal(c.receipt.carryNumerator,0);
 assert.equal(c.receipt.limitedByAvailableWater,false);
 const d=loss(s,28125,H);assert.equal(d.receipt.massKg,0);assert.equal(d.receipt.limitedByAvailableWater,true);
 assert.equal(d.receipt.inventoryRevision,1);
 drink(s,1);
 assert.equal(loss(s,H,H+9375).receipt.massKg,0);
 assert.equal(s.consumption.reservoirMassKg(2),.5);
 loss(s,H+9375,H+9376,2,{expectedInventoryRevision:1},/Stale/);
 loss(s,H+9376,H+9377,2,{},/interval/);
});
test('shared and separate waste owners, individual cursors, temperatures and unrelated water',()=>{
 const s=setup([water(.125,'body-water:2',12),water(.5,'body-water:2',42),water(.5,'body-water:3',33),water(.5,'body-water:4',5),water(.25,WASTE),water(.125,'structure:5')],
  [body(2),body(3),body(4)],[reg(2,375000),reg(3,250000),reg(4,500000,OTHER)],[WASTE,OTHER]);
 assert.equal(loss(s,0,H,2).receipt.movements.length,2);
 loss(s,0,H,3);loss(s,0,H,4);
 const r=inspectTurnoverBoundary(capture(s),s.registry);
 assert.equal(r.wasteWaterKg,1.375);assert.equal(r.unrelatedWaterKg,.125);
 assert.equal(s.consumption.wasteMassKg(WASTE),.875);
 assert.equal(s.consumption.wasteMassKg(OTHER),.5);
 assert.deepEqual(s.inventory.forOwner(WASTE).map(x=>x.temperatureC),[12,20,42,33]);
 drink(s,1,.125,2,{sourceOwnerId:WASTE},/Invalid source owner/);
 assert.throws(()=>PhysicalConsumption.initialize(PhysicalInventory.initialize([water(.5,WASTE)]),[WASTE],[body()],{wasteOwners:[WASTE],individuals:[reg()]}),/Invalid source owner/);
});
test('staged whole then split rollback and zero-rate interval preserve state',()=>{
 const s=setup([water(.125,'body-water:2'),water(.5,'body-water:2')],[body()],[reg(2,375000)],[WASTE],Number.MAX_SAFE_INTEGER);
 const before=capture(s);
 loss(s,0,H,2,{},/./);assert.deepEqual(capture(s),before);
 const z=setup([water(.5,'body-water:2')],[body()],[reg(2,0)]);
 assert.equal(loss(z,0,H).receipt.massKg,0);assert.equal(z.inventory.revision,0);
 loss(z,0,H,2,{},/interval/);
});
test('paired continuation with nonzero fractional carry reproduces exact receipts and snapshots',()=>{
 const s=setup([water(1),water(.5,'body-water:2')],[body()],[reg(2,125000)]);
 loss(s,0,9375);const b=restore(s);
 for(const x of [s,b])loss(x,0,9375,2,{},/interval/);
 assert.deepEqual(loss(s,9375,28125),loss(b,9375,28125));
 assert.deepEqual(drink(s,1,.25),drink(b,1,.25));
 assert.deepEqual(loss(s,28125,H),loss(b,28125,H));
 assert.deepEqual(capture(s),capture(b));
});
test('audit rejects forged receipt, missing owner, unrelated timing and physiological changes',()=>{
 const s=setup([water(.5,'body-water:2')],[body()],[reg(2,125000)]);
 const before=capture(s),request={agentId:2,startMs:0,endMs:H,expectedInventoryRevision:0};
 const {receipt}=loss(s,0,H),after=capture(s);
 assert.throws(()=>auditTurnoverBoundary(before,after,s.registry,request,{...receipt,carryNumerator:1}),/receipt/);
 assert.throws(()=>auditTurnoverBoundary(before,after,s.registry,request,null),/rejection/);
 assert.throws(()=>inspectTurnoverBoundary(after,{owners:s.registry.owners.filter(x=>x.ownerId!==WASTE)}),/orphan|registry/);
 const mutated=structuredClone(after);mutated.consumption.bodies[0].physiology.thirst=0;
 assert.throws(()=>auditTurnoverBoundary(before,mutated,s.registry,request,receipt),/physiology/);
 const changed=structuredClone(after);changed.consumption.waterTurnover.individuals[0].throughMs++;
 assert.throws(()=>auditTurnoverBoundary(before,changed,s.registry,request,receipt),/turnover state/);
});

test('committed drinking survives a later failed turnover: partial-tick recovery must not replay drink',()=>{
 const s=setup([water(.5),water(.125,'body-water:2')],[body(2,1)],[reg(2,375000)],[WASTE],Number.MAX_SAFE_INTEGER);
 const d=drink(s,1);
 assert.equal(d.receipt.massKg,.5);
 const committed=capture(s);
 loss(s,0,H,2,{},/./);
 assert.deepEqual(capture(s),committed);
 assert.equal(s.consumption.getWaterTurnover(2).throughMs,0);
 assert.equal(s.consumption.getBody(2).lastSequence,1);
 assert.equal(s.consumption.reservoirMassKg(2),.625);
 drink(s,1,.5,2,{},/sequence/);
 assert.deepEqual(capture(s),committed);
});
