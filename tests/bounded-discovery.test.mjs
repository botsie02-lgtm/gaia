import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld } from '../.sim-test/world.js';
import { observeAgent } from '../.sim-test/perception/index.js';
import { AgentMemory } from '../.sim-test/memory/index.js';
import { knownWaterRequest } from '../.sim-test/agents/index.js';
import { createDiscoveryState, observeDiscovery, planDiscovery, restoreDiscoveryState } from '../.sim-test/agents/navigation/discovery.js';

function fixture(range=2){
 const w=createWorld(42,{agentMode:'knowledge',perceptionRange:range,memoryCapacity:32}),a=w.agents[0];
 w.agents=[a];w.deposits=[];w.terrain.fill('grass');Object.assign(a,{x:12,y:12});
 w.hub.x=40;w.hub.y=30;
 const g={width:w.width,height:w.height};
 let state=createDiscoveryState(a.id,g);
 return {w,a,g,sample(){w.tick++;const o=observeAgent(w,a.id,{range});const m=a.memory.update(o);state=observeDiscovery(state,o);return {o,m,state};},
 setState(s){state=s;}};
}
test('bounded observation sketch counts actual sight, not repeated requests or stationary resampling',()=>{
 const f=fixture(),a=f.sample(),plan=planDiscovery(a.o,a.m,a.state);
 assert.ok(plan.decision);assert.ok(Object.isFrozen(plan.nextState));
 assert.deepEqual(planDiscovery(a.o,a.m,a.state),plan);
 assert.equal(a.state.target,null);
 f.setState(plan.nextState);
 const b=f.sample();
 assert.deepEqual(b.state.seen,a.state.seen);
 assert.deepEqual(b.state.coverage,a.state.coverage);
 assert.deepEqual(b.state.visits,a.state.visits);
 assert.equal(b.state.targetAge,0);
 const restored=restoreDiscoveryState(JSON.parse(JSON.stringify(b.state)));
 assert.deepEqual(restored,b.state);
 assert.ok(Object.isFrozen(restored.seen));
 Object.assign(f.a,plan.decision.action.to);
 const c=f.sample();
 assert.equal(c.state.seen.length,256);
 assert.equal(c.state.coverage.length,64);
 assert.equal(c.state.attempts.length,64);
 assert.equal(c.state.visits.length,256);
 assert.ok(c.state.coverage.reduce((x,y)=>x+y,0)>b.state.coverage.reduce((x,y)=>x+y,0));
 assert.equal(c.state.targetAge,1);
 assert.throws(()=>restoreDiscoveryState({...restored,seen:[0]}));
 assert.throws(()=>restoreDiscoveryState({...restored,visits:restored.visits.map(()=>256)}));
 assert.throws(()=>observeDiscovery(c.state,c.o));
 assert.throws(()=>planDiscovery(c.o,{...c.m,observerId:999},c.state));
});
test('safe search never traverses unseen terrain or current water, even with stale remembered passability',()=>{
 const f=fixture();f.w.terrain.fill('water');
 f.w.terrain[12*f.w.width+12]='grass';
 f.w.terrain[12*f.w.width+13]='grass';
 const a=f.sample();
 f.w.terrain[12*f.w.width+13]='water';
 const b=f.sample();
 // Deliberately include older terrain evidence; current sight must win.
 const stale={...b.m,entries:a.m.entries};
 assert.equal(planDiscovery(b.o,stale,b.state).decision,null);
 const zero=fixture(0),z=zero.sample();
 assert.equal(planDiscovery(z.o,z.m,z.state).decision,null);
});
test('hidden terrain and unrelated cargo or hub labels cannot affect a survey decision',()=>{
 const a=fixture(),b=fixture();
 b.a.cargo.wood=3;b.w.hub.x=50;b.w.hub.y=32;
 // Different hidden terrain and ordinary deposits, not visible at either origin.
 b.w.terrain[0]='water';b.w.deposits.push({id:999,kind:'deposit',material:'wood',x:0,y:1,amount:5});
 const x=a.sample(),y=b.sample();
 assert.deepEqual(x.o,y.o);assert.deepEqual(x.m,y.m);
 assert.deepEqual(planDiscovery(x.o,x.m,x.state),planDiscovery(y.o,y.m,y.state));
});
test('observed source exhaustion supersedes remembered positive quantity; discovery never fabricates a drink',()=>{
 const f=fixture(),p=f.sample();
 const water={id:999,kind:'water-source',x:f.a.x+1,y:f.a.y,availableKg:1};
 const mem=new AgentMemory(f.a.id,32,'navigation');
 const positive={...p.o,waterSources:[water]};
 const m=mem.update(positive);
 assert.ok(knownWaterRequest(positive,m,.5,1));
 const exhausted={...positive,tick:positive.tick+1,waterSources:[{...water,availableKg:0}]};
 const next=mem.update(exhausted);
 assert.equal(knownWaterRequest(exhausted,next,.5,1),null);
 assert.equal(knownWaterRequest(exhausted,{...m,lastObservationTick:exhausted.tick},.5,1),null);
 const state=observeDiscovery(p.state,exhausted);
 const plan=planDiscovery(exhausted,next,state);
 assert.ok(!plan.decision||plan.decision.action.kind==='move');
});

test('unseen water locations and quantities do not change local survey, while actual sight retires a waypoint',()=>{
 const f=fixture(),p=f.sample();
 const hiddenA={...f.w,waterSources:[{id:999,kind:'water-source',x:0,y:0,availableKg:1}]};
 const hiddenB={...f.w,waterSources:[{id:999,kind:'water-source',x:50,y:30,availableKg:50}]};
 const oa=observeAgent(hiddenA,f.a.id,{range:2}),ob=observeAgent(hiddenB,f.a.id,{range:2});
 assert.deepEqual(oa,ob);
 assert.deepEqual(planDiscovery(oa,p.m,p.state),planDiscovery(ob,p.m,p.state));
 const plan=planDiscovery(p.o,p.m,p.state);
 f.setState(plan.nextState);
 // Fixture movement, not a policy claim of traversability. The target is
 // geometrical and must be retired from actual observed tiles.
 const target=plan.nextState.target;
 Object.assign(f.a,{x:Math.round((target%8)*(f.g.width-1)/7),
   y:Math.round(Math.floor(target/8)*(f.g.height-1)/7)});
 const q=f.sample();
 assert.equal(q.state.target,null);
 assert.ok(q.o.terrain.some(t=>t.x===f.a.x&&t.y===f.a.y));
});
