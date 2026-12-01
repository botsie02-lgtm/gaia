import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, stepWorld, executeAgentAction, CARGO_LIMIT, nextStep } from '../.sim-test/world.js';
import { completeAgentTick } from '../.sim-test/world-biology.js';
import { individualDrinking } from '../.sim-test/world-drinking.js';
import { observeAgent } from '../.sim-test/perception/index.js';
import { decideMotivatedAgent } from '../.sim-test/agents/motivations/index.js';
import { createDiscoveryState, observeDiscovery, planDiscovery } from '../.sim-test/agents/navigation/discovery.js';
import { extendedScenarios, shortScenarios, distant, dose, thirsty } from '../scripts/benchmark-drinking.mjs';

const key=p=>p.x+':'+p.y;
const neighbors=p=>[{x:p.x+1,y:p.y},{x:p.x-1,y:p.y},{x:p.x,y:p.y+1},{x:p.x,y:p.y-1}];
export const scenarios=()=>[...extendedScenarios().filter(([l])=>l.includes('finite')),shortScenarios().find(([l])=>l==='distant')];
export function tracker(a){return {id:a.id,seen:new Set(),visited:new Set([key(a)]),search:0,repeated:0,noNovel:0,forgottenEdges:0,unseenEdges:0,loaded:0,homeward:0,disconnected:0,first:null,firstSight:null,firstDrink:null,drinks:0,delivery:0,full:0,maxFull:0,fullRun:0,peak:0,memorySum:0,pressureSum:0,pressureTicks:0,trace:[]};}
export function record(t,a,w,prior){
 const o=a.observation,m=a.memory.snapshot(),out=a.lastOutcome;
 const known=new Map(m.entries.filter(e=>e.value.kind==='terrain'&&e.status!=='absent').map(e=>[key(e.value),e.value.terrain]));
 for(const p of o.terrain)known.set(key(p),p.terrain);
 const queue=[o.observer],reach=new Set([key(o.observer)]);
 for(let i=0;i<queue.length;i++)for(const p of neighbors(queue[i]))if(!reach.has(key(p))&&known.has(key(p))&&known.get(key(p))!=='water'){reach.add(key(p));queue.push(p);}
 const novel=o.terrain.filter(p=>!t.seen.has(key(p))).length;
 for(const p of o.terrain)t.seen.add(key(p));
 if(o.waterSources?.length)t.firstSight??=w.tick;
 if(o.waterSources?.some(s=>s.availableKg>=w.drinking.doseKg))t.first??=w.tick;
 if(out.kind==='drink'){t.firstDrink??=w.tick;t.drinks++;}
 if(out.kind==='deliver')t.delivery+=prior;
 const cargo=a.cargo.wood+a.cargo.stone;
 t.fullRun=cargo===3?t.fullRun+1:0;t.full+=Number(cargo===3);t.maxFull=Math.max(t.maxFull,t.fullRun);
 t.peak=Math.max(t.peak,m.entries.length);t.memorySum+=m.entries.length;
 if(out.kind==='move'&&a.motivation.selectedGoal==='obtain-water'&&a.motivation.evaluations.find(e=>e.goal==='obtain-water').feasibility==='search-only'){
  t.search++;t.repeated+=Number(t.visited.has(key(a)));t.noNovel+=Number(novel===0);
  const hub=o.hub??m.entries.find(e=>e.status!=='absent'&&e.value.kind==='hub')?.value;
  if(hub){t.disconnected+=Number(!reach.has(key(hub)));if(prior>0)t.homeward+=Number(Math.abs(a.x-hub.x)+Math.abs(a.y-hub.y)<Math.abs(o.observer.x-hub.x)+Math.abs(o.observer.y-hub.y));}
  t.loaded+=Number(prior>0);
  const edge=new Set();for(const p of queue)for(const n of neighbors(p))if(n.x>=0&&n.y>=0&&n.x<w.width&&n.y<w.height&&!known.has(key(n)))edge.add(key(n));
  for(const k of edge){if(t.seen.has(k))t.forgottenEdges++;else t.unseenEdges++;}
  if(m.searchPressure){t.pressureSum+=m.searchPressure.reduce((n,v)=>n+v,0)/m.searchPressure.length;t.pressureTicks++;}
  if(t.trace.length===8)t.trace.shift();t.trace.push([w.tick,key(a),novel,reach.size,prior]);
 }
 t.visited.add(key(a));
}
export function summary(label,w,ts){
 const sum=k=>ts.reduce((n,t)=>n+t[k],0);
 return {label,discovered:ts.filter(t=>t.first!==null).length,sighted:ts.filter(t=>t.firstSight!==null).length,drinking:ts.filter(t=>t.drinks>0).length,drinks:sum('drinks'),first:ts.map(t=>t.first),firstSight:ts.map(t=>t.firstSight),firstDrink:ts.map(t=>t.firstDrink),remaining:w.waterSources?.reduce((n,s)=>n+s.availableKg,0)??0,
 search:sum('search'),repeated:sum('repeated'),noNovel:sum('noNovel'),forgottenEdges:sum('forgottenEdges'),unseenEdges:sum('unseenEdges'),loaded:sum('loaded'),homeward:sum('homeward'),disconnected:sum('disconnected'),
 coverage:ts.reduce((n,t)=>n+t.seen.size,0),visited:ts.reduce((n,t)=>n+t.visited.size,0),union:new Set(ts.flatMap(t=>[...t.seen])).size,delivery:sum('delivery'),full:sum('full'),maxFull:Math.max(...ts.map(t=>t.maxFull)),peak:Math.max(...ts.map(t=>t.peak)),meanMemory:sum('memorySum')/(w.tick*ts.length),meanCondition:w.agents.reduce((n,a)=>n+a.biology.condition,0)/w.agents.length,zeroCondition:w.agents.filter(a=>a.biology.condition===0).length};
}
test('unchanged full World reproduces QA drinking failures and local observation evidence',()=>{
 for(const [label,c] of scenarios()){
  const {seed,ticks,...opts}=c,w=createWorld(seed,{...opts,agentMode:'motivated',resourceMode:'physical',biology:opts.biology??true,eventCapacity:opts.eventCapacity??256});
  const ts=w.agents.map(tracker);
  for(let i=0;i<ticks;i++){const prior=w.agents.map(a=>a.cargo.wood+a.cargo.stone);stepWorld(w);w.agents.forEach((a,j)=>record(ts[j],a,w,prior[j]));}
  const row=summary(label,w,ts);
  console.log('GAIA_DISCOVERY_BASE '+JSON.stringify(row));
  console.log('GAIA_DISCOVERY_TRACE '+JSON.stringify({label,agents:ts.map(({seen,visited,...t})=>({...t,seen:seen.size,visited:visited.size}))}));
  if(label==='seed7-finite-near')assert.equal(row.drinking,14);
  if(label==='seed7-finite-distant'){assert.equal(row.discovered,1);assert.equal(row.drinking,1);assert.equal(row.remaining,6.5);}
  if(label==='distant'){assert.equal(row.search,2463);assert.equal(row.discovered,0);assert.equal(row.delivery,0);}
 }
});

function controller(label,c,candidate){
 const {seed,ticks,...opts}=c,w=createWorld(seed,{...opts,agentMode:'motivated',resourceMode:'physical',biology:opts.biology??true,eventCapacity:opts.eventCapacity??256});
 const agents=[...w.agents].sort((a,b)=>a.id-b.id),ts=agents.map(tracker);
 const states=new Map(agents.map(a=>[a.id,createDiscoveryState(a.id,{width:w.width,height:w.height})]));
 const totalMass=()=>w.physicalInventory.snapshot().samples.reduce((n,s)=>n+s.massKg,0);
 const initial=totalMass(),initialWater=w.waterSources?.reduce((n,s)=>n+s.availableKg,0)??0;
 let replaced=0,searchRejected=0,knownApproach=0,relief=0;
 for(let i=0;i<ticks;i++){
  w.tick++;
  const prior=agents.map(a=>a.cargo.wood+a.cargo.stone);
  for(const a of agents){
   const observation=observeAgent(w,a.id,{range:w.perceptionRange}),memory=a.memory.update(observation);
   const own={energy:a.energy,resting:a.resting,cargo:{...a.cargo}},policy={width:w.width,height:w.height,cargoLimit:CARGO_LIMIT};
   const drinking=individualDrinking(w,a);
   const result=decideMotivatedAgent({observation,memory,own,policy,biology:a.biology,biologyConfig:w.biology.config,previous:a.goalState,...(drinking?{drinking}:{})},w.motivationConfig);
   a.observation=observation;a.goalState=result.nextState;a.decision=result.decision;
   a.motivation={desiredGoal:result.desiredGoal,selectedGoal:result.selectedGoal,reason:result.reason,evaluations:result.evaluations};
   if(candidate){
    let state=observeDiscovery(states.get(a.id),observation);
    const evaluation=result.evaluations.find(e=>e.goal===result.selectedGoal);
    if((result.selectedGoal==='obtain-water'||result.selectedGoal==='obtain-food')&&evaluation?.feasibility==='search-only'&&result.decision.action.kind==='move'){
     const plan=planDiscovery(observation,memory,state);
     if(plan.decision){a.decision=plan.decision;state=plan.nextState;replaced++;}
    }
    states.set(a.id,state);
   }
  }
  agents.forEach((a,j)=>{
   const out=executeAgentAction(w,a,a.decision.action);
   completeAgentTick(w,a,out);
   if(out.kind==='rejected'&&a.decision.intention.includes('(survey)'))searchRejected++;
   if(out.kind==='move'&&a.motivation.selectedGoal==='obtain-water'&&a.motivation.evaluations.find(e=>e.goal==='obtain-water').feasibility==='requestable')knownApproach++;
   relief+=out.drinking?.thirstRelief??0;
   record(ts[j],a,w,prior[j]);
  });
  // Match depletion cleanup, but omit construction/hearth/thermal phases in BOTH arms.
  w.deposits=w.deposits.filter(d=>d.amount>0);
  assert.equal(totalMass(),initial);
  if(w.consumption)assert.equal(w.waterSources.reduce((n,s)=>n+s.availableKg,0)+agents.reduce((n,a)=>n+w.consumption.reservoirMassKg(a.id),0),initialWater);
 }
 const row={...summary(label,w,ts),candidate,replaced,searchRejected,knownApproach,relief};
 assert.ok(row.peak<=c.memoryCapacity);
 assert.equal(searchRejected,0);
 return row;
}
test('matched partial controllers compare bounded survey and ordinary arbitration using actual actions',()=>{
 const extraBase={ticks:300,perceptionRange:2,memoryCapacity:32,tickDurationSeconds:300,biology:thirsty,thermal:false};
 // Held-out interior site, defined only in scenario setup. No coordinate
 // from this fixture is passed to the survey module.
 const hw=createWorld(99),aim={x:Math.floor(hw.width*.2),y:Math.floor(hw.height*.7)};
 const land=hw.terrain.flatMap((v,i)=>v==='water'?[]:[{x:i%hw.width,y:Math.floor(i/hw.width)}]);
 land.sort((a,b)=>Math.abs(a.x-aim.x)+Math.abs(a.y-aim.y)-Math.abs(b.x-aim.x)-Math.abs(b.y-aim.y)||a.y-b.y||a.x-b.x);
 const interior=land.find(p=>nextStep(hw,hw.hub,p));
 const extra=[
  ['seed99-interior',{...extraBase,seed:99,drinking:dose([{...interior,massKg:7,temperatureC:20}])}],
  ['seed42-distant',{...extraBase,seed:42,drinking:dose([distant(42,7)])}],
  ['seed2026-distant',{...extraBase,seed:2026,drinking:dose([distant(2026,7)])}],
  ['unavailable',{...extraBase,seed:42,drinking:false}],
  ['below-dose',{...extraBase,seed:42,drinking:dose([{x:26,y:17,massKg:.25,temperatureC:20}])}],
  ['zero-sight',shortScenarios().find(([l])=>l==='zero-sight')[1]]
 ];
 for(const [label,c] of [...scenarios(),...extra]){
  const before=controller(label,c,false),after=controller(label,c,true);
  console.log('GAIA_DISCOVERY_PAIR '+JSON.stringify({before,after}));
  if(label==='unavailable'||label==='below-dose')assert.equal(after.drinks,0);
  if(label==='seed7-finite-near'){
   assert.equal(before.drinking,14);assert.equal(after.drinking,14);
  }
  if(label==='seed7-finite-distant'){
   assert.equal(before.discovered,1);assert.equal(before.remaining,6.5);
   assert.ok(after.discovered>before.discovered&&after.drinking>before.drinking);
   assert.ok(Math.min(...after.first.filter(t=>t!==null))<293);
  }
  if(label==='distant'){
   assert.equal(before.search,2463);assert.equal(before.discovered,0);
   assert.ok(after.discovered>0&&after.drinks>0);
  }
  if(label==='zero-sight')assert.equal(after.replaced,0);
  if(label==='seed99-interior')assert.deepEqual(controller(label,c,true),after);

 }
});
