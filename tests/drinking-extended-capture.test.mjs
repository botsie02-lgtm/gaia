// One-time extended matrix evidence capture; removed from default CI after measurement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { extendedScenarios, measure } from '../scripts/benchmark-drinking.mjs';
test('extended autonomous drinking comparison',()=>{
 for(const [label,c] of extendedScenarios()){
  const {report:r}=measure(label,c);
  assert.equal(Object.values(r.actual).reduce((n,v)=>n+v,0),c.ticks*(c.agentCount??14));
  if(c.drinking)assert.deepEqual(r.initial.massByMaterialKg,r.final.massByMaterialKg);
 }
});
