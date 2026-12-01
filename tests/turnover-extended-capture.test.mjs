import test from 'node:test';
import assert from 'node:assert/strict';
import { fractionalRun } from '../scripts/benchmark-turnover.mjs';
import { extendedScenarios,measure } from '../scripts/benchmark-drinking.mjs';
test('one-time extended baseline capture; remove after measurement',()=>{
 const f=fractionalRun();assert.equal(f.intervals,3600);
 for(const [label,c] of extendedScenarios()){
  const {report:r}=measure(label,c);
  assert.equal(Object.values(r.actual).reduce((n,v)=>n+v,0),c.ticks*(c.agentCount??14));
  if(c.drinking)assert.deepEqual(r.initial.massByMaterialKg,r.final.massByMaterialKg);
 }
});
