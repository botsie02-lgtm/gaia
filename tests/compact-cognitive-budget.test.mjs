import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {initial,advance,admit,encode} from '../scripts/cognitive-budget-probe.mjs';
import {pack,unpack,restoreTuple} from '../scripts/compact-cognitive-budget.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const expected=[
'bdeb677401228c98ab291bbc9055ea79b650ce049059d1bdd19cda1003878f2e','51045fb0bf90617ab045c5701c8bf2b900e24ec0d216de14f903512e56dff5f6','0a4b940dedaf04d633192ec5b7c2f8cb39fb5964d3e912e19445b00bc126ea27',
'c7e104f4d0ea4b3acda0ee1e1723eacada94d68537a60160e61fd58389e88e63','b0a03a276ed2261be28b41513fcc8d5d13d424bd0f275bf8bb9a3a280ec6c2c9','fed590fdc76f1bb239e6f9c1632fb76d26fe2746a49ed5016bb3d8b793ce90a3',
'3dafed604ccc4935c9a686c5f41e445d51ca68263a7381787366157ccf985238','9c3facff79cdfdb619e741cc1e267a4c80209229898631f291266261b724d478','99e160ab2f28014c02cc8a5c5373aadb56a29e9bb6dbf0a7c11185f216776813',
'cb650c0c001514ad6d899733d1f84070f47333a8a242536cfa788c0f0bcb4262','30e95ddb229632b0b2015be44afe352ebfbb003b5f0973154ae7d3dbe1a56b09','f7cc4bac45869458f1500d784f136c79a22e518cb98099d13594788fc3df9133',
'464117521481c41a4fde55274fb52cbb7efc7177c0be5107ddf078ffee78f89b','5c31e99959b96411e1a78d0fe1b2a9c13c9435369d82d5383c57dabb5fda09fa','235a9ccf7bed6411c626c9867817d9819eadaeda3718ddb7b219880f214b1941',
'7cf761bee7264da871115b64d70c509690003d5305745dacc043242c773e174d','b53da8feeec366686d6f399e89c971bdf9cbcb1a5f8e8f226d0cc999397a1e00','007d4e172b362e6a414dfdf36048cd84f81534ce3dd5e2f896456ec55d14bd00'];
const state80=()=>{const s=initial(7);for(let i=1;i<=80;i++)advance(s,i,true);return s;};
test('tuple retains all fields and pending identity through deterministic eviction and continuation',()=>{
 const s=state80(),raw=pack(s),d=restoreTuple(raw,7,80,true);assert.deepEqual(d,s);assert.equal(pack(d),raw);
 assert.deepEqual(d.active,s.active);assert.deepEqual(d.pending,s.pending);
 assert.equal(pack(Object.fromEntries(Object.entries(s).reverse())),raw);
 const k=s.pending.topicKey;for(let i=100;i<150;i++){admit(s,i,80);admit(d,i,80);}
 assert.ok(s.topics.some(x=>x.key===k));assert.deepEqual(s,d);assert.equal(s.topics.length,32);assert.deepEqual(s.rollingActionBudget,{epoch:5,attempts:1,probeAttempts:1});
 for(let i=81;i<=160;i++){advance(s,i,true);advance(d,i,true);assert.equal(pack(s),pack(d));}
 assert.throws(()=>advance(d,160,true));
});
test('tuple rejects malformed version, shape, numbers, chronology and foreign pending identity',()=>{
 const s=state80(),raw=pack(s);const mutate=f=>{const t=JSON.parse(raw);f(t);return JSON.stringify(t);};
 for(const bad of [mutate(t=>t[1]++),mutate(t=>t.push(null)),mutate(t=>t[2].pop()),mutate(t=>t[2][8].pop()),mutate(t=>t[2][7][0].push(0)),mutate(t=>t[2][8][0]=65536),mutate(t=>t[2][10][3]=-1),' '+raw,raw.slice(0,-1),' '.repeat(32769)])assert.throws(()=>unpack(bad));
 for(const bad of [mutate(t=>t[2][10][0]++),mutate(t=>t[2][10][1]++),mutate(t=>t[2][10][6]++),mutate(t=>t[2][12].reverse())])assert.throws(()=>restoreTuple(bad,7,80,true));
 assert.throws(()=>restoreTuple(raw,8,80,true));assert.throws(()=>restoreTuple(raw,7,79,true));
 assert.throws(()=>pack({...s,extra:0}));assert.throws(()=>pack({...s,ownerId:NaN}));assert.throws(()=>pack({...s,lastResolvedTick:-0}));
});
test('all 18 original population checkpoints preserve exact canonical digest and state caps',()=>{
 let index=0;for(const population of [14,100,1000])for(const stress of [false,true]){
  const states=Array.from({length:population},(_,i)=>initial(i+1));let previous=0;
  for(const horizon of [200,600,1000]){
   for(let t=previous+1;t<=horizon;t++)for(const s of states)advance(s,t,stress);
   const wires=states.map(pack),decoded=wires.map(unpack);assert.deepEqual(decoded,states);
   assert.equal(hash('['+decoded.map(encode).join(',')+']'),expected[index++]);
   const sizes=wires.map(x=>Buffer.byteLength(x)).sort((a,b)=>a-b);assert.ok(sizes.at(-1)<=32768);if(!stress)assert.ok(sizes[Math.ceil(population/2)-1]<=8192);
   previous=horizon;
  }
 }assert.equal(index,expected.length);
});
