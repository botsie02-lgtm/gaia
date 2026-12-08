import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {initial,advance,admit,encode,restore} from '../scripts/cognitive-budget-probe.mjs';
test('synthetic cognitive checkpoint preserves pending identity, canonical bytes and monotone ticket sequence',()=>{
 const s=initial(7);for(let i=1;i<=80;i++)advance(s,i,true);
 assert.ok(s.active&&s.pending);assert.equal(s.topics.length,32);assert.equal(s.recentEvidence.length,64);
 const raw=encode(s),copy=restore(raw,7,80,true);assert.equal(encode(copy),raw);
 assert.throws(()=>restore(raw,8,80,true));assert.throws(()=>restore(raw,7,79,true));
 for(const mutate of [x=>x.worldScope='foreign',x=>x.pending.investigationSequence++,x=>x.nextInvestigationSequence--,x=>x.topics.push(x.topics[0]),x=>x.recentEvidence.reverse()]){
  const bad=JSON.parse(raw);mutate(bad);assert.throws(()=>restore(encode(bad),7,80,true));
 }
 const pending=s.pending.topicKey,quota=structuredClone(s.rollingActionBudget);
 for(let k=100;k<150;k++)admit(s,k,80);
 assert.ok(s.topics.some(t=>t.key===pending));assert.deepEqual(s.rollingActionBudget,quota);assert.equal(s.topics.length,32);
 advance(copy,81,true);assert.equal(copy.pending,null);assert.equal(copy.lastResolvedTick,81);assert.throws(()=>advance(copy,81,true));
});
test('synthetic population diagnostic runs all 18 owner/horizon/retention combinations',()=>{
 for(const n of [14,100,1000])for(const mode of ['ordinary','stress']){
  const output=execFileSync(process.execPath,['scripts/cognitive-budget-probe.mjs',String(n),mode],{encoding:'utf8'});
  const rows=output.trim().split('\n').map(line=>JSON.parse(line.slice('GAIA_ICCC_SYNTHETIC_BUDGET '.length)));
  assert.deepEqual(rows.map(r=>r.horizon),[200,600,1000]);
  for(const r of rows){assert.equal(r.population,n);assert.ok(r.ownerBytesMax<=32768&&r.totalOwnerBytes<=n*32768);assert.equal(r.evictions,mode==='stress'?n*(r.horizon-32):0);}
  console.log(output.trim());
 }
});
