import test from 'node:test';
import assert from 'node:assert/strict';
import {EffectManager,KINDS,LIMITS,interpolatePoint} from '../../../src/game/effects/manager.mjs';
import {drawEffects} from '../../../src/game/effects/canvas.mjs';
const p=Object.freeze({x:20,y:30});
function manager(settings){const m=new EffectManager(settings);m.reset('s1');return m;}
const event=(eventId,extra={})=>({worldSessionId:'s1',eventId,observedAtMs:0,
  outcome:'committed',kind:'resource.harvested',position:p,...extra});
test('every procedural effect emits finite detached marks and expires',()=>{
  for(const kind of KINDS){
    const m=manager({quality:'high'});
    assert.ok(m.emit(kind,p,{x:90,y:70})>0,kind);
    const before=m.frame();
    m.advance(200);
    for(const f of m.frame()) assert.ok(Number.isFinite(f.x)&&Number.isFinite(f.y)&&f.alpha>=0&&f.alpha<=1);
    before[0].x=999;
    assert.notEqual(m.frame()[0].x,999);
    m.advance(2000);assert.equal(m.size,0,kind);
  }
});
test('capacity and per-clock allocation budget hold under repeated bursts',()=>{
  for(const quality of Object.keys(LIMITS)){
    const m=manager({quality});
    for(let i=0;i<500;i++)m.emit('rain',p);
    assert.equal(m.size,LIMITS[quality]);
    m.advance(2000);
    for(let i=0;i<500;i++)m.emit('rain',p);
    assert.equal(m.size,LIMITS[quality]);
    m.configure({quality:'low'});assert.ok(m.size<=96);
    m.configure({density:0});assert.equal(m.size,0);assert.equal(m.emit('rain',p),0);
  }
});
test('reduced motion clears animated state, excludes ambience and uses stationary markers',()=>{
  const m=manager();m.emit('rain',p);m.configure({reducedMotion:true});
  assert.equal(m.size,0);assert.equal(m.capacity,32);
  for(const k of ['rain','smoke','water','ember'])assert.equal(m.emit(k,p),0);
  assert.equal(m.emit('projectile',p,{x:90,y:20}),1);
  const first=m.frame()[0];m.advance(100);
  assert.deepEqual([m.frame()[0].x,m.frame()[0].y],[first.x,first.y]);
  m.advance(250);assert.equal(m.size,0);
});
test('session scoped dedupe consumes rejected and unsupported IDs without emission',()=>{
  const m=manager();
  assert.equal(m.ingest(event(1)),'emitted');
  const count=m.size;
  assert.equal(m.ingest(event(1)),'duplicate');
  assert.equal(m.ingest(event(2,{outcome:'rejected'})),'ignored');
  assert.equal(m.ingest(event(3,{outcome:'pending'})),'ignored');
  assert.equal(m.ingest(event(4,{kind:'hearth.fuel_consumed'})),'unsupported');
  assert.equal(m.ingest(event(5,{kind:'magic.cast'})),'unsupported');
  assert.equal(m.ingest(event(6,{kind:{toString:null}})),'unsupported');
  assert.equal(m.ingest(event(7,{worldSessionId:'s0'})),'invalid');
  assert.equal(m.cursor,6);assert.equal(m.size,count);
});
test('gap clears effects, skips gap event and prevents replay of older IDs',()=>{
  const m=manager();m.ingest(event(1));
  assert.equal(m.ingest(event(7)),'gap');assert.equal(m.size,0);
  assert.equal(m.ingest(event(6)),'duplicate');
  assert.equal(m.ingest(event(8)),'emitted');
});
test('reset starts fresh clock and cursor, invalid old sessions cannot affect it',()=>{
  const m=manager();m.ingest(event(1));m.advance(100);
  m.reset('s2',40);assert.equal(m.size,0);assert.equal(m.now,0);
  assert.equal(m.ingest(event(41)),'invalid');assert.equal(m.cursor,40);
  assert.equal(m.ingest(event(41,{worldSessionId:'s2'})),'emitted');
  assert.equal(m.ingest(event(1,{worldSessionId:'s2'})),'duplicate');
});
test('expired and malformed positioned events advance cursor without success effects',()=>{
  const m=manager();m.advance(1200);
  assert.equal(m.ingest(event(1)),'expired');
  assert.equal(m.ingest(event(2,{observedAtMs:1200,position:{x:NaN,y:0}})),'invalid');
  assert.equal(m.ingest(event(3,{observedAtMs:1300})),'invalid');
  assert.equal(m.ingest(event(4,{observedAtMs:1200})),'emitted');
  assert.equal(m.cursor,4);
});
test('invalid settings, clock, session and effect requests do not mutate state',()=>{
  const m=manager();m.emit('dust',p);const old=m.frame();
  assert.throws(()=>m.configure({quality:'ultra'}));
  assert.throws(()=>m.configure({quality:['low']}));
  assert.throws(()=>m.configure({density:2}));
  assert.throws(()=>m.advance(-1));
  assert.throws(()=>m.reset(''));
  assert.equal(m.emit('unlisted',p),0);
  assert.equal(m.emit('projectile',p),0);
  assert.equal(m.emit('water',{x:Infinity,y:0}),0);
  assert.deepEqual(m.frame(),old);
});
test('interpolation clamps and does not mutate input or return aliases',()=>{
  const q=Object.freeze({x:40,y:50});
  assert.deepEqual(interpolatePoint(p,q,.5),{x:30,y:40});
  assert.deepEqual(interpolatePoint(p,q,2),q);
  assert.notEqual(interpolatePoint(p,q,2),q);
  assert.throws(()=>interpolatePoint(p,q,NaN));
});
test('reset reproduces seeded visual fixtures; draw restores Canvas state',()=>{
  const m=manager({quality:'high'});
  for(const k of KINDS)m.emit(k,p,{x:80,y:80});
  m.advance(150);const first=m.frame();
  m.reset('s2');for(const k of KINDS)m.emit(k,p,{x:80,y:80});
  m.advance(150);assert.deepEqual(m.frame(),first);
  let saved=0,rects=0;
  const ctx={save(){saved++},restore(){saved--},fillRect(x,y,w,h){
    assert.ok([x,y,w,h].every(Number.isInteger));rects++;
  }};
  drawEffects(ctx,first);assert.equal(saved,0);assert.ok(rects>0);
  const bad={save(){saved++},restore(){saved--},fillRect(){throw Error('draw failure')}};
  assert.throws(()=>drawEffects(bad,first));assert.equal(saved,0);
});
