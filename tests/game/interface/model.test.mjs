import test from 'node:test';
import assert from 'node:assert/strict';
import { initialPlayback, playback, knowledgeView, observerView, resolveSelection, evidenceLabel, factText, quantityText, sampleText, known, unknown, disabled } from '../../../.gd001-interface-test/model.js';
import { fixtureView } from '../../../.gd001-interface-test/fixtures.js';
const p=initialPlayback();
const local=()=>fixtureView(p,'prototype');
const frame=v=>({worldSessionId:v.worldSessionId,tick:v.tick,sequence:v.sequence,observationTick:v.observationTick,self:v.self,sightings:v.objects});

test('individual view never falls back to privileged observer objects',()=>{
  const a=local(),b=fixtureView(p,'observer');
  assert.ok(!a.objects.some(o=>o.id===99));
  assert.ok(b.objects.some(o=>o.id===99));
  assert.equal(a.objects.find(o=>o.id===53).x,9);
  assert.equal(b.objects.find(o=>o.id===53).x,20);
  assert.throws(()=>knowledgeView({...b,observationTick:b.tick}),TypeError);
});
test('allowlisted projections detach nested values and omit unrelated fields',()=>{
  const input=structuredClone(frame(local()));
  input.secret='observer-only';input.self.history=['secret'];
  input.self.inventory.value.samples[0].privateState=99;
  input.sightings[0].hiddenCargo=7;
  const out=knowledgeView(input);
  assert.ok(!JSON.stringify(out).includes('secret'));
  assert.ok(!('hiddenCargo' in out.objects[0]));
  assert.ok(!('privateState' in out.self.inventory.value.samples[0]));
  input.self.inventory.value.samples[0].massKg=20;
  assert.equal(out.self.inventory.value.samples[0].massKg,.75);
  assert.ok(Object.isFrozen(out.self.inventory.value.samples[0]));
  assert.throws(()=>{out.objects.push({});},TypeError);
});
test('known zero, unknown and disabled are distinct, with physical vs legacy units',()=>{
  assert.equal(factText(known(0),String),'0');
  assert.match(factText(unknown('not observed'),String),/^Unknown/);
  assert.match(factText(disabled('not implemented'),String),/^Unavailable/);
  assert.equal(quantityText({amount:0,unit:'kg',materialId:'water'}),'0 kg · water');
  assert.match(sampleText(local().self.inventory.value.samples[0]),/#12 · wood · 0.75 kg · 20 °C · solid/);
  const legacy=fixtureView(playback(p,{kind:'reset',seed:42}),'prototype');
  assert.equal(legacy.self.biology.state,'disabled');
  assert.equal(legacy.self.inventory.value.kind,'legacy');
  assert.equal(legacy.self.inventory.value.quantities[1].amount,0);
});
test('historical and absence evidence stays dated, not live availability',()=>{
  const a=local();
  assert.match(evidenceLabel(a.objects.find(o=>o.id===52),a),/Remembered.*116/);
  assert.match(evidenceLabel(a.objects.find(o=>o.id===53),a),/Not at last location.*119.*115/);
  const older=knowledgeView({...frame(a),tick:a.tick+1});
  assert.match(evidenceLabel(older.objects[0],older),/older than frame/);
});
test('reject impossible observation times and duplicate objects',()=>{
  const a=frame(local());
  assert.throws(()=>knowledgeView({...a,observationTick:a.tick+1}),RangeError);
  assert.throws(()=>knowledgeView({...a,sightings:[{...a.sightings[0],observedTick:a.tick-1}]}),RangeError);
  assert.throws(()=>knowledgeView({...a,sightings:[a.sightings[0],a.sightings[0]]}),RangeError);
  assert.throws(()=>knowledgeView({...a,sightings:[{...a.sightings[0],evidence:'absent'}]}),RangeError);
});
test('selection is scoped by session, mode and current record membership',()=>{
  const a=local(),s={session:a.worldSessionId,mode:a.mode,id:31};
  assert.equal(resolveSelection(a,s).id,31);
  assert.equal(resolveSelection(fixtureView(p,'observer'),s),null);
  assert.equal(resolveSelection(fixtureView(playback(p,{kind:'reset',seed:p.seed}),'prototype'),s),null);
  const later=playback(playback(p,{kind:'step'}),{kind:'step'});
  assert.equal(resolveSelection(fixtureView(later,'prototype'),s),null);
});
test('replay step pauses, speed changes only cadence, finite end and reset',()=>{
  let x=playback(p,{kind:'toggle'});assert.equal(x.running,true);
  x=playback(x,{kind:'speed',value:60});assert.equal(x.frame,0);
  x=playback(x,{kind:'step'});assert.equal(x.frame,1);assert.equal(x.running,false);
  assert.strictEqual(playback(x,{kind:'pulse'}),x);
  x=playback(x,{kind:'toggle'});x=playback(x,{kind:'pulse'});x=playback(x,{kind:'pulse'});
  assert.equal(x.frame,3);assert.equal(x.running,false);
  assert.equal(playback(x,{kind:'step'}).frame,3);
  const reset=playback(x,{kind:'reset',seed:0});assert.equal(reset.frame,0);assert.equal(reset.seed,0);
  assert.equal(reset.session,x.session+1);assert.equal(reset.speed,60);
  assert.throws(()=>playback(reset,{kind:'reset',seed:NaN}),RangeError);
});
test('invalid biology, mass, energy or skill records fail closed',()=>{
  const a=frame(local());
  const b=structuredClone(a);b.self.biology.value.condition=-1;
  assert.throws(()=>knowledgeView(b),RangeError);
  const c=structuredClone(a);c.self.inventory.value.samples[0].massKg=0;
  assert.throws(()=>knowledgeView(c),RangeError);
  const d=structuredClone(a);d.self.energy.value=101;
  assert.throws(()=>knowledgeView(d),RangeError);
  const e=structuredClone(a);e.self.gathering.value.successes=100;
  assert.throws(()=>knowledgeView(e),RangeError);
});
test('identical seed and frame produce equal records without mutating playback',()=>{
  assert.deepEqual(fixtureView(p,'prototype'),fixtureView(p,'prototype'));
  assert.deepEqual(p,initialPlayback());
  assert.deepEqual(observerView({worldSessionId:'fixture',tick:0,sequence:0,self:local().self,objects:[]}).objects,[]);
});
