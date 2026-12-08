import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,stepWorld,executeAgentAction,snapshot} from '../.sim-test/world.js';
import {SUCROSE_FOOD_PROFILE as F} from '../.sim-test/biology/consumption/index.js';
import {individualDrinking} from '../.sim-test/world-drinking.js';
import {individualFeeding} from '../.sim-test/world-feeding.js';
import {distant} from '../scripts/benchmark-drinking.mjs';
import {sensibleEnergyJ} from '../.sim-test/thermal/index.js';
import {createHash} from 'node:crypto';

const key=p=>p.x+':'+p.y;
const mass=w=>Object.fromEntries(Object.entries(w.physicalInventory.snapshot().samples.reduce((a,s)=>(a[s.materialId]=(a[s.materialId]??0)+s.massKg,a),{})).sort());
const energy=w=>w.physicalInventory.snapshot().samples.reduce((n,s)=>n+sensibleEnergyJ(s),0);
const base={agentMode:'motivated',resourceMode:'physical',biology:{initial:{hunger:.95,thirst:.95,fatigue:0,condition:1}},
 adaptive:true,discovery:true,searchRecovery:true,thermal:false,waterTurnover:false,tickDurationSeconds:60,perceptionRange:2,eventCapacity:256};
function scenario(seed,layout,capacity,small=false){
 const initial=createWorld(seed,small?{agentCount:1}:{});
 const p={x:initial.agents[0].x,y:initial.agents[0].y},far=distant(seed,40);
 const fp=layout==='reversed'||layout==='distant-both'?far:p;
 const wp=layout==='near-both'||layout==='reversed'?p:far;
 return createWorld(seed,{...base,...(small?{agentCount:1}:{}),memoryCapacity:capacity,
  feeding:{sources:[{x:fp.x,y:fp.y,materialId:F.materialId,foodProfileId:F.id,massKg:16,temperatureC:25}],biologicalProfileId:F.biologicalProfileId,doseKg:.125,digestiveCapacityKg:small?.125:1,hungerReliefPerKg:small?.1:6.4},
  drinking:{sources:[{x:wp.x,y:wp.y,massKg:40,temperatureC:20}],doseKg:.5,bodyCapacityKg:small?.5:2,thirstReliefPerKg:small?.1:1.6}});
}
test('Sprint014 independent capacity positive control: actual retained doses with source stock remaining',()=>{
 const w=scenario(42,'near-both',32,true),a=w.agents[0],f=w.foodSources[0],v=w.waterSources[0],before=mass(w),j=energy(w);
 assert.equal(key(a),key(f));assert.equal(key(a),key(v));
 const fa={kind:'feed',targetId:f.id,sequence:individualFeeding(w,a).sequence,foodProfileId:f.foodProfileId};
 const wa={kind:'drink',targetId:v.id,sequence:individualDrinking(w,a).sequence};
 const fr=executeAgentAction(w,a,fa),wr=executeAgentAction(w,a,wa);
 assert.equal(fr.kind,'feed');assert.equal(wr.kind,'drink');
 assert.ok(fr.feeding.hungerRelief>0);assert.ok(wr.drinking.thirstRelief>0);
 assert.equal(w.consumption.digestiveMassKg(a.id),.125);assert.equal(w.consumption.reservoirMassKg(a.id),.5);
 assert.equal(f.availableKg,15.875);assert.equal(v.availableKg,39.5);
 assert.equal(individualFeeding(w,a).freeCapacityKg,0);assert.equal(individualDrinking(w,a).freeCapacityKg,0);
 const fs=individualFeeding(w,a).sequence,ws=individualDrinking(w,a).sequence,rev=w.physicalInventory.revision;
 const rejectedF=executeAgentAction(w,a,{...fa,sequence:fs}),rejectedW=executeAgentAction(w,a,{...wa,sequence:ws});
 assert.equal(rejectedF.kind,'rejected');assert.equal(rejectedF.reason,'feed-rejected');
 assert.equal(rejectedW.kind,'rejected');assert.equal(rejectedW.reason,'drink-rejected');
 assert.equal(w.physicalInventory.revision,rev);assert.equal(individualFeeding(w,a).sequence,fs);assert.equal(individualDrinking(w,a).sequence,ws);
 assert.deepEqual(mass(w),before);assert.ok(Math.abs(energy(w)-j)<=1e-12*Math.max(1,j));
 stepWorld(w);
 const p=a.recoveryArbitration;
 for(const goal of ['obtain-food','obtain-water']){
  const e=p.base.evaluations.find(x=>x.goal===goal);
  assert.ok(e.urgency>=.55);assert.equal(e.feasibility,'blocked');assert.notEqual(p.selectedGoal,goal);
 }
 console.log('GAIA_REACQUISITION_CAPACITY '+JSON.stringify({agent:a.id,foodKg:f.availableKg,waterKg:v.availableKg,foodHeld:w.consumption.digestiveMassKg(a.id),waterHeld:w.consumption.reservoirMassKg(a.id),feedSequence:fs,drinkSequence:ws,rejections:[rejectedF.reason,rejectedW.reason],selected:p.selectedGoal,foodUrgency:p.base.evaluations.find(e=>e.goal==='obtain-food').urgency,waterUrgency:p.base.evaluations.find(e=>e.goal==='obtain-water').urgency}));
});

// Independent local graph reconstruction for diagnostics only. The observer
// never supplies these records or global stock to decision policy.
function reachable(o,m){
 const terrain=new Map();
 for(const e of m.entries)if(e.status!=='absent'&&e.value.kind==='terrain')terrain.set(key(e.value),e.value.terrain);
 for(const t of o.terrain)terrain.set(key(t),t.terrain);
 const q=[{x:o.observer.x,y:o.observer.y}],seen=new Set([key(q[0])]);
 for(let i=0;i<q.length;i++)for(const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]){
  const p={x:q[i].x+dx,y:q[i].y+dy},k=key(p);
  if(seen.has(k)||!terrain.has(k)||terrain.get(k)==='water')continue;
  seen.add(k);q.push(p);
 }
 return seen;
}
const categories=['capacity','scarce','rest','visible-reachable','visible-disconnected','stale-reachable','stale-disconnected','absent-marker','evicted-after-sight','never-seen'];
function track(){return {sight:new Set(),lastSeen:null,firstSight:null,firstPositive:null,lastPositive:null,positive:0,relief:0,maxGap:0,gap:0,urgent:0,counts:Object.fromEntries(categories.map(k=>[k,0])),routeNotRequestable:0,requestableNotSelected:0,reacquiredSight:0,retainedToEvicted:0,priorVisible:false,priorRetained:false};}
function run(seed,layout,cap,ticks,emit){
 const w=scenario(seed,layout,cap),startMass=mass(w),startJ=energy(w);
 const tracks=w.agents.map(a=>({id:a.id,food:track(),water:track(),full:0,delivered:0}));
 let maxError=0;
 for(let i=1;i<=ticks;i++){
  const pre=w.agents.map(a=>({food:individualFeeding(w,a),water:individualDrinking(w,a),cargo:a.cargo.wood+a.cargo.stone}));
  const stock={food:w.foodSources.some(s=>s.availableKg>=w.feeding.doseKg),water:w.waterSources.some(s=>s.availableKg>=w.drinking.doseKg)};
  stepWorld(w);
  for(const [idx,a] of w.agents.entries()){
   const t=tracks[idx],o=a.observation,m=a.memory.snapshot(),p=a.recoveryArbitration,out=a.lastOutcome,graph=reachable(o,m);
   assert.equal(o.tick,w.tick);assert.equal(m.lastObservationTick,w.tick);assert.equal(out.tick,w.tick);
   assert.ok(m.entries.length<=cap);
   for(const [k,goal] of [['food','obtain-food'],['water','obtain-water']]){
    const n=t[k],c=pre[idx][k],source=(k==='food'?w.foodSources:w.waterSources)[0],kind=k+'-source';
    const v=(k==='food'?o.foodSources:o.waterSources)?.find(s=>s.id===source.id);
    const e=m.entries.find(e=>e.value.kind===kind&&e.value.id===source.id);
    const earlier=n.sight.has(source.id);
    if(v){if(earlier&&!n.priorVisible)n.reacquiredSight++;n.sight.add(v.id);n.firstSight??=w.tick;n.lastSeen=w.tick;}
    if(n.priorRetained&&!e)n.retainedToEvicted++;
    n.priorRetained=!!e;n.priorVisible=!!v;
    const b=p.base.evaluations.find(e=>e.goal===goal);
    if(b.urgency>=.55){
     n.urgent++;
     let reason;
     if(c.freeCapacityKg<c.doseKg)reason='capacity';
     else if(!stock[k])reason='scarce';
     else if(p.reason==='mandatory-rest')reason='rest';
     else if(v)reason=graph.has(key(v))?'visible-reachable':'visible-disconnected';
     else if(e?.status==='absent')reason='absent-marker';
     else if(e)reason=graph.has(key(e.value))?'stale-reachable':'stale-disconnected';
     else reason=earlier?'evicted-after-sight':'never-seen';
     n.counts[reason]++;
     if((reason==='visible-reachable'||reason==='stale-reachable')&&b.feasibility!=='requestable')n.routeNotRequestable++;
     if(b.feasibility==='requestable'&&p.selectedGoal!==goal)n.requestableNotSelected++;
     if(reason==='capacity')assert.notEqual(p.selectedGoal,goal);
    }
    const receipt=k==='food'?out.feeding:out.drinking,relief=k==='food'?receipt?.hungerRelief:receipt?.thirstRelief;
    if(relief>0){n.positive++;n.relief+=relief;n.firstPositive??=w.tick;n.lastPositive=w.tick;n.gap=0;}
    else {n.gap++;n.maxGap=Math.max(n.maxGap,n.gap);}
   }
   t.full+=Number(a.cargo.wood+a.cargo.stone===3);
   if(out.kind==='deliver')t.delivered+=pre[idx].cargo;
  }
  assert.deepEqual(mass(w),startMass);
  maxError=Math.max(maxError,Math.abs(energy(w)-startJ));assert.ok(maxError<=1e-12*Math.max(1,startJ));
  if([200,600,1000].includes(i)||i===ticks){
   const individuals=tracks.map((t,idx)=>{
    const a=w.agents[idx];const result={id:t.id,condition:a.biology.condition,full:t.full,delivered:t.delivered};
    for(const k of ['food','water']){const {sight,priorVisible,priorRetained,...n}=t[k];assert.equal(Object.values(n.counts).reduce((a,b)=>a+b,0),n.urgent);result[k]={...n,counts:{...n.counts}};}
    return result;
   });
   if(emit)console.log('GAIA_REACQUISITION '+JSON.stringify({seed,layout,memoryCapacity:cap,tick:i,foodStock:w.foodSources[0].availableKg,waterStock:w.waterSources[0].availableKg,maxError,individuals}));
  }
 }
 return createHash('sha256').update(JSON.stringify(snapshot(w))).digest('hex');
}
test('Sprint014 observer-only authoritative R reacquisition, retention and long-duration reliability',()=>{
 for(const [seed,layout,ticks] of [[31415,'separated',1000],[8080,'reversed',1000],[73,'distant-both',600]]){
  for(const cap of [32,128]){
   const digest=run(seed,layout,cap,ticks,true);
   console.log('GAIA_REACQUISITION_DIGEST '+JSON.stringify({seed,layout,cap,ticks,digest}));
  }
 }
 // Smaller exact deterministic replay control, not a claim of full restore.
 assert.equal(run(42,'near-both',32,40,false),run(42,'near-both',32,40,false));
});
